import type { AppData, Flashcard, StudySession } from '../types/models';

export interface StudyHistoryEntry {
  cardBefore: Flashcard;
  cardAfter: Flashcard;
  sessionBefore: StudySession;
  sessionAfter: StudySession;
}

export interface StudyHistoryState {
  undoStack: StudyHistoryEntry[];
  redoStack: StudyHistoryEntry[];
}

export function createEmptyHistory(): StudyHistoryState {
  return {
    undoStack: [],
    redoStack: [],
  };
}

/**
 * Records a new answer transition and immediately clears the redo stack.
 */
export function pushHistoryEntry(
  history: StudyHistoryState,
  entry: StudyHistoryEntry
): StudyHistoryState {
  return {
    undoStack: [...history.undoStack, entry],
    redoStack: [],
  };
}

export type HistoryTransitionResult =
  | { ok: true; data: AppData; history: StudyHistoryState }
  | { ok: false };

export function applyUndo(
  state: AppData,
  history: StudyHistoryState
): HistoryTransitionResult {
  const session = state.activeSession;
  if (!session || session.mode !== 'normal') {
    return { ok: false };
  }

  const lastEntry = history.undoStack[history.undoStack.length - 1];
  if (!lastEntry || lastEntry.sessionBefore.id !== session.id) {
    return { ok: false };
  }

  const cardExists = state.cards.some((card) => card.id === lastEntry.cardBefore.id);
  if (!cardExists) {
    return { ok: false };
  }

  return {
    ok: true,
    data: {
      ...state,
      cards: state.cards.map((card) =>
        card.id === lastEntry.cardBefore.id ? lastEntry.cardBefore : card
      ),
      activeSession: lastEntry.sessionBefore,
    },
    history: {
      undoStack: history.undoStack.slice(0, -1),
      redoStack: [...history.redoStack, lastEntry],
    },
  };
}

export function applyRedo(
  state: AppData,
  history: StudyHistoryState
): HistoryTransitionResult {
  const session = state.activeSession;
  if (!session || session.mode !== 'normal') {
    return { ok: false };
  }

  const lastEntry = history.redoStack[history.redoStack.length - 1];
  if (!lastEntry || lastEntry.sessionAfter.id !== session.id) {
    return { ok: false };
  }

  const cardExists = state.cards.some((card) => card.id === lastEntry.cardAfter.id);
  if (!cardExists) {
    return { ok: false };
  }

  return {
    ok: true,
    data: {
      ...state,
      cards: state.cards.map((card) =>
        card.id === lastEntry.cardAfter.id ? lastEntry.cardAfter : card
      ),
      activeSession: lastEntry.sessionAfter,
    },
    history: {
      undoStack: [...history.undoStack, lastEntry],
      redoStack: history.redoStack.slice(0, -1),
    },
  };
}
