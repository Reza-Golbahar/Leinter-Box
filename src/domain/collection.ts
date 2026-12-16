import type { AppData, Deck, Flashcard, IntervalUnit, StudySession } from '../types/models';
import { createFlashcard } from './leitner';

export type ActionResult<T = undefined> =
  | { ok: true; data: AppData; payload: T }
  | { ok: false; error: string };

export function validateDeckName(
  name: string,
  existingDecks: readonly Deck[],
  excludeDeckId?: string
): { ok: true; trimmed: string } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Deck name cannot be empty.' };
  }

  const normalized = trimmed.toLowerCase();
  const isDuplicate = existingDecks.some(
    (deck) => deck.id !== excludeDeckId && deck.name.trim().toLowerCase() === normalized
  );
  if (isDuplicate) {
    return { ok: false, error: 'A deck with this name already exists.' };
  }

  return { ok: true, trimmed };
}

export function validateCardFields(
  question: string,
  answer: string
): { ok: true; question: string; answer: string } | { ok: false; error: string } {
  const trimmedQuestion = question.trim();
  const trimmedAnswer = answer.trim();

  if (trimmedQuestion.length === 0) {
    return { ok: false, error: 'Question cannot be empty.' };
  }
  if (trimmedAnswer.length === 0) {
    return { ok: false, error: 'Answer cannot be empty.' };
  }

  return { ok: true, question: trimmedQuestion, answer: trimmedAnswer };
}

export function addDeck(
  state: AppData,
  id: string,
  name: string,
  now: number = Date.now()
): ActionResult<Deck> {
  const validation = validateDeckName(name, state.decks);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const newDeck: Deck = {
    id,
    name: validation.trimmed,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    payload: newDeck,
    data: {
      ...state,
      decks: [...state.decks, newDeck],
    },
  };
}

export function renameDeck(
  state: AppData,
  deckId: string,
  newName: string,
  now: number = Date.now()
): ActionResult<Deck> {
  const existing = state.decks.find((deck) => deck.id === deckId);
  if (!existing) {
    return { ok: false, error: 'Deck not found.' };
  }

  const validation = validateDeckName(newName, state.decks, deckId);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const updatedDeck: Deck = {
    ...existing,
    name: validation.trimmed,
    updatedAt: now,
  };

  return {
    ok: true,
    payload: updatedDeck,
    data: {
      ...state,
      decks: state.decks.map((deck) => (deck.id === deckId ? updatedDeck : deck)),
    },
  };
}

/**
 * Deletes a deck and cascades deletion to all its flashcards, cloze notes,
 * and any unfinished study session belonging to that deck.
 */
export function deleteDeckCascade(state: AppData, deckId: string): AppData {
  return {
    ...state,
    decks: state.decks.filter((deck) => deck.id !== deckId),
    cards: state.cards.filter((card) => card.deckId !== deckId),
    clozeNotes: state.clozeNotes.filter((note) => note.deckId !== deckId),
    activeSession:
      state.activeSession && state.activeSession.deckId === deckId
        ? null
        : state.activeSession,
  };
}

export function addFlashcard(
  state: AppData,
  params: { id: string; deckId: string; question: string; answer: string },
  now: number = Date.now()
): ActionResult<Flashcard> {
  const deckExists = state.decks.some((deck) => deck.id === params.deckId);
  if (!deckExists) {
    return { ok: false, error: 'Target deck does not exist.' };
  }

  const validation = validateCardFields(params.question, params.answer);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const card = createFlashcard({
    id: params.id,
    deckId: params.deckId,
    question: validation.question,
    answer: validation.answer,
    now,
  });

  return {
    ok: true,
    payload: card,
    data: {
      ...state,
      cards: [...state.cards, card],
    },
  };
}

export function updateFlashcard(
  state: AppData,
  cardId: string,
  question: string,
  answer: string,
  now: number = Date.now()
): ActionResult<Flashcard> {
  const existing = state.cards.find((card) => card.id === cardId);
  if (!existing) {
    return { ok: false, error: 'Flashcard not found.' };
  }

  const validation = validateCardFields(question, answer);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const updatedCard: Flashcard = {
    ...existing,
    question: validation.question,
    answer: validation.answer,
    updatedAt: now,
  };

  return {
    ok: true,
    payload: updatedCard,
    data: {
      ...state,
      cards: state.cards.map((card) => (card.id === cardId ? updatedCard : card)),
    },
  };
}

function pruneCardFromSession(
  session: StudySession | null,
  deletedCardId: string
): StudySession | null {
  if (!session) return null;

  const deletedIdx = session.cardIds.indexOf(deletedCardId);
  if (deletedIdx === -1) return session;

  const nextCardIds = session.cardIds.filter((id) => id !== deletedCardId);
  if (nextCardIds.length === 0) return null;

  let nextIndex = session.currentIndex;
  let nextStep = session.step;

  if (deletedIdx < session.currentIndex) {
    nextIndex = session.currentIndex - 1;
  } else if (deletedIdx === session.currentIndex) {
    nextStep = 'question';
  }

  if (nextIndex >= nextCardIds.length) {
    return null;
  }

  return {
    ...session,
    cardIds: nextCardIds,
    currentIndex: nextIndex,
    step: nextStep,
  };
}

export function deleteFlashcard(state: AppData, cardId: string): AppData {
  return {
    ...state,
    cards: state.cards.filter((card) => card.id !== cardId),
    activeSession: pruneCardFromSession(state.activeSession, cardId),
  };
}

export function updateIntervalUnit(state: AppData, intervalUnit: IntervalUnit): AppData {
  return {
    ...state,
    settings: {
      ...state.settings,
      intervalUnit,
    },
  };
}
