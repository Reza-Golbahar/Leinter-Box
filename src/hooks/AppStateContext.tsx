import { createContext, useContext } from 'react';
import type {
  AppData,
  ClozeNote,
  Deck,
  Flashcard,
  IntervalUnit,
} from '../types/models';

export type MutationFeedback<T = undefined> =
  | { ok: true; payload: T }
  | { ok: false; error: string };

export interface AppStateContextValue {
  data: AppData;
  storageNotice: string | null;
  dismissStorageNotice: () => void;
  updateData: (updater: (prev: AppData) => AppData) => void;
  createDeck: (name: string) => MutationFeedback<Deck>;
  editDeckName: (deckId: string, name: string) => MutationFeedback<Deck>;
  removeDeck: (deckId: string) => void;
  createCard: (
    deckId: string,
    question: string,
    answer: string
  ) => MutationFeedback<Flashcard>;
  editCard: (
    cardId: string,
    question: string,
    answer: string
  ) => MutationFeedback<Flashcard>;
  removeCard: (cardId: string) => void;
  createClozeNote: (
    deckId: string,
    sourceText: string
  ) => MutationFeedback<{ note: ClozeNote; addedCount: number }>;
  editClozeNote: (
    noteId: string,
    sourceText: string
  ) => MutationFeedback<{
    note: ClozeNote;
    keptCount: number;
    addedCount: number;
    removedCount: number;
  }>;
  removeClozeNote: (noteId: string) => void;
  setIntervalUnit: (unit: IntervalUnit) => void;
}

export const AppStateContext = createContext<AppStateContextValue | null>(null);

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
}
