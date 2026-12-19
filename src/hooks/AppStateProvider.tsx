import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  createClozeNoteWithCards,
  deleteClozeNoteCascade,
  updateClozeNoteWithCards,
} from '../domain/cloze';
import {
  addDeck,
  addFlashcard,
  deleteDeckCascade,
  deleteFlashcard,
  renameDeck,
  updateFlashcard,
  updateIntervalUnit,
} from '../domain/collection';
import { generateId } from '../domain/id';
import { loadAppData, saveAppData } from '../storage/localStorage';
import type {
  AppData,
  ClozeNote,
  Deck,
  Flashcard,
  IntervalUnit,
} from '../types/models';
import {
  AppStateContext,
  type AppStateContextValue,
  type MutationFeedback,
} from './AppStateContext';

interface StoredAppState {
  data: AppData;
  storageNotice: string | null;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoredAppState>(() => {
    const loaded = loadAppData();
    return {
      data: loaded.data,
      storageNotice: loaded.warning,
    };
  });

  const commitData = useCallback((nextData: AppData) => {
    const saveResult = saveAppData(nextData);
    setState((prev) => ({
      data: nextData,
      storageNotice: saveResult.ok ? prev.storageNotice : saveResult.error,
    }));
  }, []);

  const dismissStorageNotice = useCallback(() => {
    setState((prev) => ({
      ...prev,
      storageNotice: null,
    }));
  }, []);

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setState((prev) => {
      const nextData = updater(prev.data);
      const saveResult = saveAppData(nextData);
      return {
        data: nextData,
        storageNotice: saveResult.ok ? prev.storageNotice : saveResult.error,
      };
    });
  }, []);

  const createDeck = useCallback(
    (name: string): MutationFeedback<Deck> => {
      const result = addDeck(state.data, generateId(), name);
      if (!result.ok) return result;
      commitData(result.data);
      return { ok: true, payload: result.payload };
    },
    [state.data, commitData]
  );

  const editDeckName = useCallback(
    (deckId: string, name: string): MutationFeedback<Deck> => {
      const result = renameDeck(state.data, deckId, name);
      if (!result.ok) return result;
      commitData(result.data);
      return { ok: true, payload: result.payload };
    },
    [state.data, commitData]
  );

  const removeDeck = useCallback(
    (deckId: string) => {
      updateData((prev) => deleteDeckCascade(prev, deckId));
    },
    [updateData]
  );

  const createCard = useCallback(
    (deckId: string, question: string, answer: string): MutationFeedback<Flashcard> => {
      const result = addFlashcard(state.data, {
        id: generateId(),
        deckId,
        question,
        answer,
      });
      if (!result.ok) return result;
      commitData(result.data);
      return { ok: true, payload: result.payload };
    },
    [state.data, commitData]
  );

  const editCard = useCallback(
    (cardId: string, question: string, answer: string): MutationFeedback<Flashcard> => {
      const result = updateFlashcard(state.data, cardId, question, answer);
      if (!result.ok) return result;
      commitData(result.data);
      return { ok: true, payload: result.payload };
    },
    [state.data, commitData]
  );

  const removeCard = useCallback(
    (cardId: string) => {
      updateData((prev) => deleteFlashcard(prev, cardId));
    },
    [updateData]
  );

  const createClozeNote = useCallback(
    (
      deckId: string,
      sourceText: string
    ): MutationFeedback<{ note: ClozeNote; addedCount: number }> => {
      const result = createClozeNoteWithCards(state.data, {
        noteId: generateId(),
        deckId,
        sourceText,
        createCardId: generateId,
      });
      if (!result.ok) return result;
      commitData(result.data);
      return {
        ok: true,
        payload: { note: result.note, addedCount: result.addedCount },
      };
    },
    [state.data, commitData]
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
      const result = updateClozeNoteWithCards(state.data, {
        noteId,
        sourceText,
        createCardId: generateId,
      });
      if (!result.ok) return result;
      commitData(result.data);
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
    [state.data, commitData]
  );

  const removeClozeNote = useCallback(
    (noteId: string) => {
      updateData((prev) => deleteClozeNoteCascade(prev, noteId));
    },
    [updateData]
  );

  const setIntervalUnit = useCallback(
    (unit: IntervalUnit) => {
      updateData((prev) => updateIntervalUnit(prev, unit));
    },
    [updateData]
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      data: state.data,
      storageNotice: state.storageNotice,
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
      state.data,
      state.storageNotice,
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
