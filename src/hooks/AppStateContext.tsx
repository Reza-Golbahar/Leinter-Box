import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  addDeck,
  addFlashcard,
  deleteDeckCascade,
  deleteFlashcard,
  renameDeck,
  updateFlashcard,
  updateIntervalUnit,
} from '../domain/collection';
import {
  createClozeNoteWithCards,
  deleteClozeNoteCascade,
  updateClozeNoteWithCards,
} from '../domain/cloze';
import { generateId } from '../domain/id';
import { loadAppData, saveAppData } from '../storage/localStorage';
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

interface AppStateContextValue {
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

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const initialLoadRef = useRef<ReturnType<typeof loadAppData> | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadAppData();
  }

  const [data, setData] = useState<AppData>(initialLoadRef.current.data);
  const [storageNotice, setStorageNotice] = useState<string | null>(
    initialLoadRef.current.warning
  );

  // Persist every state change immediately to LocalStorage
  useEffect(() => {
    const result = saveAppData(data);
    if (!result.ok) {
      setStorageNotice(result.error);
    }
  }, [data]);

  const dismissStorageNotice = useCallback(() => {
    setStorageNotice(null);
  }, []);

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => updater(prev));
  }, []);

  const createDeck = useCallback(
    (name: string): MutationFeedback<Deck> => {
      const result = addDeck(data, generateId(), name);
      if (!result.ok) return result;
      setData(result.data);
      return { ok: true, payload: result.payload };
    },
    [data]
  );

  const editDeckName = useCallback(
    (deckId: string, name: string): MutationFeedback<Deck> => {
      const result = renameDeck(data, deckId, name);
      if (!result.ok) return result;
      setData(result.data);
      return { ok: true, payload: result.payload };
    },
    [data]
  );

  const removeDeck = useCallback((deckId: string) => {
    setData((prev) => deleteDeckCascade(prev, deckId));
  }, []);

  const createCard = useCallback(
    (deckId: string, question: string, answer: string): MutationFeedback<Flashcard> => {
      const result = addFlashcard(data, {
        id: generateId(),
        deckId,
        question,
        answer,
      });
      if (!result.ok) return result;
      setData(result.data);
      return { ok: true, payload: result.payload };
    },
    [data]
  );

  const editCard = useCallback(
    (cardId: string, question: string, answer: string): MutationFeedback<Flashcard> => {
      const result = updateFlashcard(data, cardId, question, answer);
      if (!result.ok) return result;
      setData(result.data);
      return { ok: true, payload: result.payload };
    },
    [data]
  );

  const removeCard = useCallback((cardId: string) => {
    setData((prev) => deleteFlashcard(prev, cardId));
  }, []);

  const createClozeNote = useCallback(
    (
      deckId: string,
      sourceText: string
    ): MutationFeedback<{ note: ClozeNote; addedCount: number }> => {
      const result = createClozeNoteWithCards(data, {
        noteId: generateId(),
        deckId,
        sourceText,
        createCardId: generateId,
      });
      if (!result.ok) return result;
      setData(result.data);
      return {
        ok: true,
        payload: { note: result.note, addedCount: result.addedCount },
      };
    },
    [data]
  );

  const editClozeNote = useCallback(
    (
      noteId: string,
      sourceText: string
    ): MutationFeedback<{
      note: ClozeNote;
      keptCount: number;
      addedCount: number;
      removedCount: number;
    }> => {
      const result = updateClozeNoteWithCards(data, {
        noteId,
        sourceText,
        createCardId: generateId,
      });
      if (!result.ok) return result;
      setData(result.data);
      return {
        ok: true,
        payload: {
          note: result.note,
          keptCount: result.keptCount,
          addedCount: result.addedCount,
          removedCount: result.removedCount,
        },
      };
    },
    [data]
  );

  const removeClozeNote = useCallback((noteId: string) => {
    setData((prev) => deleteClozeNoteCascade(prev, noteId));
  }, []);

  const setIntervalUnit = useCallback((unit: IntervalUnit) => {
    setData((prev) => updateIntervalUnit(prev, unit));
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      data,
      storageNotice,
      dismissStorageNotice,
      updateData,
      createDeck,
      editDeckName,
      removeDeck,
      createCard,
      editCard,
      removeCard,
      createClozeNote,
      editClozeNote,
      removeClozeNote,
      setIntervalUnit,
    }),
    [
      data,
      storageNotice,
      dismissStorageNotice,
      updateData,
      createDeck,
      editDeckName,
      removeDeck,
      createCard,
      editCard,
      removeCard,
      createClozeNote,
      editClozeNote,
      removeClozeNote,
      setIntervalUnit,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
}
