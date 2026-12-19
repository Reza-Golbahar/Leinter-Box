import type { AppData, ClozeNote, Flashcard } from '../types/models';
import { pruneCardsFromSession } from './collection';
import { createFlashcard } from './leitner';

export const CLOZE_PLACEHOLDER = '[...]';

export interface ParsedClozeBlank {
  index: number;
  answer: string;
  question: string;
}

export type ClozeParseResult =
  | { ok: true; blanks: ParsedClozeBlank[] }
  | { ok: false; error: string };

interface ClozeSegment {
  type: 'text' | 'blank';
  value: string;
  blankIndex?: number;
}

/**
 * Parses `[[...]]` cloze syntax and builds one question/answer pair per blank.
 * Rejects empty text, missing blanks, empty blanks, nested brackets, and unmatched delimiters.
 */
export function parseClozeText(sourceText: string): ClozeParseResult {
  if (sourceText.trim().length === 0) {
    return { ok: false, error: 'Cloze text cannot be empty.' };
  }

  const segments: ClozeSegment[] = [];
  let buffer = '';
  let inBlank = false;
  let blankCount = 0;
  let i = 0;

  while (i < sourceText.length) {
    const twoChars = sourceText.slice(i, i + 2);

    if (twoChars === '[[') {
      if (inBlank) {
        return { ok: false, error: 'Nested "[[" brackets are not allowed.' };
      }
      if (buffer.length > 0) {
        segments.push({ type: 'text', value: buffer });
        buffer = '';
      }
      inBlank = true;
      i += 2;
      continue;
    }

    if (twoChars === ']]') {
      if (!inBlank) {
        return {
          ok: false,
          error: 'Unexpected closing "]]" without a matching "[[".',
        };
      }
      const trimmedAnswer = buffer.trim();
      if (trimmedAnswer.length === 0) {
        return { ok: false, error: 'Cloze blanks "[[ ]]" cannot be empty.' };
      }
      segments.push({
        type: 'blank',
        value: trimmedAnswer,
        blankIndex: blankCount,
      });
      blankCount += 1;
      buffer = '';
      inBlank = false;
      i += 2;
      continue;
    }

    buffer += sourceText.charAt(i);
    i += 1;
  }

  if (inBlank) {
    return { ok: false, error: 'Unclosed cloze bracket "[[" found.' };
  }

  if (buffer.length > 0) {
    segments.push({ type: 'text', value: buffer });
  }

  if (blankCount === 0) {
    return {
      ok: false,
      error: 'Include at least one cloze blank wrapped in [[...]].',
    };
  }

  const blanks: ParsedClozeBlank[] = [];
  for (let targetIdx = 0; targetIdx < blankCount; targetIdx += 1) {
    let answer = '';
    let question = '';

    for (const segment of segments) {
      if (segment.type === 'text') {
        question += segment.value;
      } else if (segment.blankIndex === targetIdx) {
        answer = segment.value;
        question += CLOZE_PLACEHOLDER;
      } else {
        question += segment.value;
      }
    }

    blanks.push({
      index: targetIdx,
      answer,
      question: question.trim(),
    });
  }

  return { ok: true, blanks };
}

export interface ClozeDiffMatch {
  kept: Array<{ existingCard: Flashcard; newBlank: ParsedClozeBlank }>;
  added: ParsedClozeBlank[];
  removed: Flashcard[];
}

/**
 * Matches existing cloze cards to newly parsed blanks using:
 * 1) Longest Common Subsequence (LCS) on answer text to preserve order & duplicates
 * 2) Exact-answer fallback for reordered blanks
 * Unchanged blanks keep their exact id, box, and nextReviewAt.
 */
export function matchClozeBlanks(
  existingCards: readonly Flashcard[],
  newBlanks: readonly ParsedClozeBlank[]
): ClozeDiffMatch {
  const sortedExisting = [...existingCards].sort(
    (a, b) => (a.clozeIndex ?? 0) - (b.clozeIndex ?? 0) || a.createdAt - b.createdAt
  );

  const n = sortedExisting.length;
  const m = newBlanks.length;
  const cols = m + 1;
  const dp = new Int32Array((n + 1) * cols);

  for (let i = n - 1; i >= 0; i -= 1) {
    const existingCard = sortedExisting[i];
    if (!existingCard) continue;

    for (let j = m - 1; j >= 0; j -= 1) {
      const blank = newBlanks[j];
      if (!blank) continue;

      if (existingCard.answer === blank.answer) {
        dp[i * cols + j] = (dp[(i + 1) * cols + (j + 1)] ?? 0) + 1;
      } else {
        const down = dp[(i + 1) * cols + j] ?? 0;
        const right = dp[i * cols + (j + 1)] ?? 0;
        dp[i * cols + j] = down >= right ? down : right;
      }
    }
  }

  // Pass 1: Backtrack LCS matches
  const matchedExistingIndices = new Set<number>();
  const matchedBlankIndices = new Set<number>();
  const blankToExisting = new Map<number, Flashcard>();

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const existingCard = sortedExisting[i];
    const blank = newBlanks[j];
    if (!existingCard || !blank) break;

    if (existingCard.answer === blank.answer) {
      matchedExistingIndices.add(i);
      matchedBlankIndices.add(j);
      blankToExisting.set(j, existingCard);
      i += 1;
      j += 1;
    } else if ((dp[(i + 1) * cols + j] ?? 0) >= (dp[i * cols + (j + 1)] ?? 0)) {
      i += 1;
    } else {
      j += 1;
    }
  }

  // Pass 2: Match reordered identical blanks so reordering never resets progress
  for (let bIdx = 0; bIdx < m; bIdx += 1) {
    if (matchedBlankIndices.has(bIdx)) continue;
    const blank = newBlanks[bIdx];
    if (!blank) continue;

    for (let eIdx = 0; eIdx < n; eIdx += 1) {
      if (matchedExistingIndices.has(eIdx)) continue;
      const existingCard = sortedExisting[eIdx];
      if (existingCard && existingCard.answer === blank.answer) {
        matchedExistingIndices.add(eIdx);
        matchedBlankIndices.add(bIdx);
        blankToExisting.set(bIdx, existingCard);
        break;
      }
    }
  }

  const kept: Array<{ existingCard: Flashcard; newBlank: ParsedClozeBlank }> = [];
  const added: ParsedClozeBlank[] = [];
  const removed: Flashcard[] = [];

  for (let bIdx = 0; bIdx < m; bIdx += 1) {
    const blank = newBlanks[bIdx];
    if (!blank) continue;

    const matchedCard = blankToExisting.get(bIdx);
    if (matchedCard) {
      kept.push({ existingCard: matchedCard, newBlank: blank });
    } else {
      added.push(blank);
    }
  }

  for (let eIdx = 0; eIdx < n; eIdx += 1) {
    if (!matchedExistingIndices.has(eIdx)) {
      const existingCard = sortedExisting[eIdx];
      if (existingCard) {
        removed.push(existingCard);
      }
    }
  }

  return { kept, added, removed };
}

export type ClozeMutationResult =
  | {
      ok: true;
      data: AppData;
      note: ClozeNote;
      keptCount: number;
      addedCount: number;
      removedCount: number;
    }
  | { ok: false; error: string };

export function createClozeNoteWithCards(
  state: AppData,
  params: {
    noteId: string;
    deckId: string;
    sourceText: string;
    createCardId: () => string;
  },
  now: number = Date.now()
): ClozeMutationResult {
  const deckExists = state.decks.some((deck) => deck.id === params.deckId);
  if (!deckExists) {
    return { ok: false, error: 'Target deck does not exist.' };
  }

  const parsed = parseClozeText(params.sourceText);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const trimmedSource = params.sourceText.trim();
  const note: ClozeNote = {
    id: params.noteId,
    deckId: params.deckId,
    sourceText: trimmedSource,
    createdAt: now,
    updatedAt: now,
  };

  const generatedCards: Flashcard[] = parsed.blanks.map((blank) =>
    createFlashcard({
      id: params.createCardId(),
      deckId: params.deckId,
      question: blank.question,
      answer: blank.answer,
      now,
      clozeNoteId: note.id,
      clozeIndex: blank.index,
    })
  );

  return {
    ok: true,
    note,
    keptCount: 0,
    addedCount: generatedCards.length,
    removedCount: 0,
    data: {
      ...state,
      clozeNotes: [...state.clozeNotes, note],
      cards: [...state.cards, ...generatedCards],
    },
  };
}

export function updateClozeNoteWithCards(
  state: AppData,
  params: {
    noteId: string;
    sourceText: string;
    createCardId: () => string;
  },
  now: number = Date.now()
): ClozeMutationResult {
  const existingNote = state.clozeNotes.find((note) => note.id === params.noteId);
  if (!existingNote) {
    return { ok: false, error: 'Cloze note not found.' };
  }

  const parsed = parseClozeText(params.sourceText);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const existingNoteCards = state.cards.filter(
    (card) => card.clozeNoteId === existingNote.id
  );
  const diff = matchClozeBlanks(existingNoteCards, parsed.blanks);

  const removedIds = new Set(diff.removed.map((card) => card.id));
  const keptUpdatesById = new Map<string, Flashcard>();

  for (const { existingCard, newBlank } of diff.kept) {
    const contentChanged =
      existingCard.question !== newBlank.question ||
      existingCard.clozeIndex !== newBlank.index;

    // Strictly preserve id, box, nextReviewAt, and createdAt
    keptUpdatesById.set(existingCard.id, {
      ...existingCard,
      question: newBlank.question,
      clozeIndex: newBlank.index,
      updatedAt: contentChanged ? now : existingCard.updatedAt,
    });
  }

  const addedCards: Flashcard[] = diff.added.map((blank) =>
    createFlashcard({
      id: params.createCardId(),
      deckId: existingNote.deckId,
      question: blank.question,
      answer: blank.answer,
      now,
      clozeNoteId: existingNote.id,
      clozeIndex: blank.index,
    })
  );

  const nextCards: Flashcard[] = [];
  for (const card of state.cards) {
    if (removedIds.has(card.id)) continue;
    const keptUpdated = keptUpdatesById.get(card.id);
    nextCards.push(keptUpdated ?? card);
  }
  nextCards.push(...addedCards);

  const updatedNote: ClozeNote = {
    ...existingNote,
    sourceText: params.sourceText.trim(),
    updatedAt: now,
  };

  return {
    ok: true,
    note: updatedNote,
    keptCount: diff.kept.length,
    addedCount: diff.added.length,
    removedCount: diff.removed.length,
    data: {
      ...state,
      clozeNotes: state.clozeNotes.map((note) =>
        note.id === existingNote.id ? updatedNote : note
      ),
      cards: nextCards,
      activeSession: pruneCardsFromSession(state.activeSession, removedIds),
    },
  };
}

export function deleteClozeNoteCascade(state: AppData, noteId: string): AppData {
  const removedIds = new Set(
    state.cards
      .filter((card) => card.clozeNoteId === noteId)
      .map((card) => card.id)
  );

  return {
    ...state,
    clozeNotes: state.clozeNotes.filter((note) => note.id !== noteId),
    cards: state.cards.filter((card) => card.clozeNoteId !== noteId),
    activeSession: pruneCardsFromSession(state.activeSession, removedIds),
  };
}
