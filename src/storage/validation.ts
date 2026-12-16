import type {
  ActiveSessionStep,
  AppData,
  BoxNumber,
  ClozeNote,
  Deck,
  Flashcard,
  IntervalUnit,
  SessionMode,
  Settings,
  StudySession,
} from '../types/models';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0;
}

export function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function isIntervalUnit(value: unknown): value is IntervalUnit {
  return value === 'days' || value === 'minutes';
}

function isSessionMode(value: unknown): value is SessionMode {
  return value === 'normal' || value === 'timed';
}

function isActiveSessionStep(value: unknown): value is ActiveSessionStep {
  return value === 'question' || value === 'answer';
}

function parseDeck(raw: unknown): Deck | null {
  if (!isRecord(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.name) ||
    !isFiniteNumber(raw.createdAt) ||
    !isFiniteNumber(raw.updatedAt)
  ) {
    return null;
  }

  return {
    id: raw.id,
    name: raw.name.trim(),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function parseClozeNote(raw: unknown, validDeckIds: Set<string>): ClozeNote | null {
  if (!isRecord(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.deckId) ||
    !validDeckIds.has(raw.deckId) ||
    !isNonEmptyString(raw.sourceText) ||
    !isFiniteNumber(raw.createdAt) ||
    !isFiniteNumber(raw.updatedAt)
  ) {
    return null;
  }

  return {
    id: raw.id,
    deckId: raw.deckId,
    sourceText: raw.sourceText,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function parseFlashcard(raw: unknown, validDeckIds: Set<string>): Flashcard | null {
  if (!isRecord(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.deckId) ||
    !validDeckIds.has(raw.deckId) ||
    !isNonEmptyString(raw.question) ||
    !isNonEmptyString(raw.answer) ||
    !isBoxNumber(raw.box) ||
    !isFiniteNumber(raw.nextReviewAt) ||
    !isFiniteNumber(raw.createdAt) ||
    !isFiniteNumber(raw.updatedAt)
  ) {
    return null;
  }

  const hasClozeNoteId = raw.clozeNoteId !== undefined;
  const hasClozeIndex = raw.clozeIndex !== undefined;

  if (hasClozeNoteId && !isNonEmptyString(raw.clozeNoteId)) return null;
  if (hasClozeIndex && !isNonNegativeInt(raw.clozeIndex)) return null;

  const card: Flashcard = {
    id: raw.id,
    deckId: raw.deckId,
    question: raw.question,
    answer: raw.answer,
    box: raw.box,
    nextReviewAt: raw.nextReviewAt,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };

  if (isNonEmptyString(raw.clozeNoteId)) {
    card.clozeNoteId = raw.clozeNoteId;
  }
  if (isNonNegativeInt(raw.clozeIndex)) {
    card.clozeIndex = raw.clozeIndex;
  }

  return card;
}

function parseSettings(raw: unknown): Settings | null {
  if (!isRecord(raw)) return null;
  if (!isIntervalUnit(raw.intervalUnit)) return null;
  return { intervalUnit: raw.intervalUnit };
}

function parseStudySession(
  raw: unknown,
  validDeckIds: Set<string>,
  validCardIds: Set<string>
): StudySession | null {
  if (!isRecord(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.deckId) ||
    !validDeckIds.has(raw.deckId) ||
    !isSessionMode(raw.mode) ||
    !Array.isArray(raw.cardIds) ||
    !isNonNegativeInt(raw.currentIndex) ||
    !isActiveSessionStep(raw.step) ||
    !isFiniteNumber(raw.startedAt) ||
    !isNonNegativeInt(raw.correctCount) ||
    !isNonNegativeInt(raw.wrongCount) ||
    !isNonNegativeInt(raw.timedOutCount) ||
    !isNonNegativeInt(raw.boxChangedCount)
  ) {
    return null;
  }

  const cardIds: string[] = [];
  for (const item of raw.cardIds) {
    if (!isNonEmptyString(item) || !validCardIds.has(item)) {
      return null;
    }
    cardIds.push(item);
  }

  if (cardIds.length === 0 || raw.currentIndex >= cardIds.length) {
    return null;
  }

  return {
    id: raw.id,
    deckId: raw.deckId,
    mode: raw.mode,
    cardIds,
    currentIndex: raw.currentIndex,
    step: raw.step,
    startedAt: raw.startedAt,
    correctCount: raw.correctCount,
    wrongCount: raw.wrongCount,
    timedOutCount: raw.timedOutCount,
    boxChangedCount: raw.boxChangedCount,
  };
}

export function createDefaultSettings(): Settings {
  return { intervalUnit: 'days' };
}

export function createDefaultAppData(): AppData {
  return {
    version: 1,
    decks: [],
    cards: [],
    clozeNotes: [],
    activeSession: null,
    settings: createDefaultSettings(),
  };
}

export interface RecoveryResult {
  data: AppData;
  issues: string[];
}

/**
 * Fault-tolerant loader for localStorage:
 * salvages all valid records and reports skipped/corrupted entries instead of crashing.
 */
export function recoverAppData(raw: unknown): RecoveryResult {
  if (!isRecord(raw)) {
    return {
      data: createDefaultAppData(),
      issues: ['Stored data format was invalid. Reset to default state.'],
    };
  }

  const issues: string[] = [];

  // 1. Decks
  const decks: Deck[] = [];
  const validDeckIds = new Set<string>();
  const seenDeckNames = new Set<string>();
  if (Array.isArray(raw.decks)) {
    let invalidDeckCount = 0;
    for (const item of raw.decks) {
      const deck = parseDeck(item);
      const normalizedName = deck ? deck.name.toLowerCase() : '';
      if (deck && !validDeckIds.has(deck.id) && !seenDeckNames.has(normalizedName)) {
        decks.push(deck);
        validDeckIds.add(deck.id);
        seenDeckNames.add(normalizedName);
      } else {
        invalidDeckCount += 1;
      }
    }
    if (invalidDeckCount > 0) {
      issues.push(`Skipped ${invalidDeckCount} invalid or duplicate deck(s).`);
    }
  } else if (raw.decks !== undefined) {
    issues.push('Decks list was corrupted and reset.');
  }

  // 2. Cloze Notes
  const clozeNotes: ClozeNote[] = [];
  const validNoteIds = new Set<string>();
  if (Array.isArray(raw.clozeNotes)) {
    let invalidNoteCount = 0;
    for (const item of raw.clozeNotes) {
      const note = parseClozeNote(item, validDeckIds);
      if (note && !validNoteIds.has(note.id)) {
        clozeNotes.push(note);
        validNoteIds.add(note.id);
      } else {
        invalidNoteCount += 1;
      }
    }
    if (invalidNoteCount > 0) {
      issues.push(`Skipped ${invalidNoteCount} invalid cloze note(s).`);
    }
  } else if (raw.clozeNotes !== undefined) {
    issues.push('Cloze notes list was corrupted and reset.');
  }

  // 3. Flashcards
  const cards: Flashcard[] = [];
  const validCardIds = new Set<string>();
  if (Array.isArray(raw.cards)) {
    let invalidCardCount = 0;
    for (const item of raw.cards) {
      const card = parseFlashcard(item, validDeckIds);
      if (card && !validCardIds.has(card.id)) {
        cards.push(card);
        validCardIds.add(card.id);
      } else {
        invalidCardCount += 1;
      }
    }
    if (invalidCardCount > 0) {
      issues.push(`Skipped ${invalidCardCount} invalid flashcard(s).`);
    }
  } else if (raw.cards !== undefined) {
    issues.push('Flashcards list was corrupted and reset.');
  }

  // 4. Settings
  const parsedSettings = parseSettings(raw.settings);
  if (raw.settings !== undefined && !parsedSettings) {
    issues.push('Settings were invalid and reset to defaults.');
  }
  const settings = parsedSettings ?? createDefaultSettings();

  // 5. Active Study Session
  let activeSession: StudySession | null = null;
  if (raw.activeSession !== null && raw.activeSession !== undefined) {
    const parsedSession = parseStudySession(raw.activeSession, validDeckIds, validCardIds);
    if (parsedSession) {
      activeSession = parsedSession;
    } else {
      issues.push('An unfinished study session was corrupted and cleared.');
    }
  }

  return {
    data: {
      version: 1,
      decks,
      cards,
      clozeNotes,
      activeSession,
      settings,
    },
    issues,
  };
}

export type ImportValidationResult =
  | {
      ok: true;
      data: {
        decks: Deck[];
        cards: Flashcard[];
        clozeNotes: ClozeNote[];
      };
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Strict all-or-nothing validator for JSON imports:
 * rejects the entire file if any entry is invalid so existing user data is never modified on failure.
 */
export function validateImportPayload(raw: unknown): ImportValidationResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Import file must contain a JSON object.' };
  }

  if (!Array.isArray(raw.decks) || !Array.isArray(raw.cards)) {
    return { ok: false, error: 'Import file must include "decks" and "cards" arrays.' };
  }

  if (raw.clozeNotes !== undefined && !Array.isArray(raw.clozeNotes)) {
    return { ok: false, error: '"clozeNotes" must be an array when provided.' };
  }

  const decks: Deck[] = [];
  const validDeckIds = new Set<string>();
  const seenDeckNames = new Set<string>();

  for (let i = 0; i < raw.decks.length; i += 1) {
    const deck = parseDeck(raw.decks[i]);
    if (!deck) {
      return { ok: false, error: `Deck at index ${i} is missing required fields or invalid.` };
    }
    if (validDeckIds.has(deck.id)) {
      return { ok: false, error: `Duplicate deck ID "${deck.id}" found in import file.` };
    }
    const normalizedName = deck.name.toLowerCase();
    if (seenDeckNames.has(normalizedName)) {
      return { ok: false, error: `Duplicate deck name "${deck.name}" found in import file.` };
    }
    decks.push(deck);
    validDeckIds.add(deck.id);
    seenDeckNames.add(normalizedName);
  }

  const clozeNotes: ClozeNote[] = [];
  const validNoteIds = new Set<string>();
  const rawNotes = raw.clozeNotes ?? [];
  for (let i = 0; i < rawNotes.length; i += 1) {
    const note = parseClozeNote(rawNotes[i], validDeckIds);
    if (!note) {
      return { ok: false, error: `Cloze note at index ${i} is invalid or references a missing deck.` };
    }
    if (validNoteIds.has(note.id)) {
      return { ok: false, error: `Duplicate cloze note ID "${note.id}" found in import file.` };
    }
    clozeNotes.push(note);
    validNoteIds.add(note.id);
  }

  const cards: Flashcard[] = [];
  const validCardIds = new Set<string>();
  for (let i = 0; i < raw.cards.length; i += 1) {
    const card = parseFlashcard(raw.cards[i], validDeckIds);
    if (!card) {
      return {
        ok: false,
        error: `Flashcard at index ${i} is invalid (check box 1–5, timestamps, and deckId).`,
      };
    }
    if (validCardIds.has(card.id)) {
      return { ok: false, error: `Duplicate flashcard ID "${card.id}" found in import file.` };
    }
    cards.push(card);
    validCardIds.add(card.id);
  }

  return { ok: true, data: { decks, cards, clozeNotes } };
}
