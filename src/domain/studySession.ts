import type {
  AppData,
  Flashcard,
  SessionMode,
  SessionSummary,
  StudySession,
} from '../types/models';
import { getDueCardsForDeck, getNearestNextReviewAt, reviewFlashcard } from './leitner';

export type StartSessionResult =
  | { ok: true; data: AppData; session: StudySession }
  | { ok: false; reason: 'deck_not_found' }
  | { ok: false; reason: 'active_session_exists'; activeSession: StudySession }
  | { ok: false; reason: 'no_due_cards'; nearestNextReviewAt: number | null };

export function startStudySession(
  state: AppData,
  deckId: string,
  mode: SessionMode,
  sessionId: string,
  now: number = Date.now()
): StartSessionResult {
  if (state.activeSession !== null) {
    return {
      ok: false,
      reason: 'active_session_exists',
      activeSession: state.activeSession,
    };
  }

  const deckExists = state.decks.some((deck) => deck.id === deckId);
  if (!deckExists) {
    return { ok: false, reason: 'deck_not_found' };
  }

  const dueCards = getDueCardsForDeck(state.cards, deckId, now);
  if (dueCards.length === 0) {
    return {
      ok: false,
      reason: 'no_due_cards',
      nearestNextReviewAt: getNearestNextReviewAt(state.cards, deckId, now),
    };
  }

  const session: StudySession = {
    id: sessionId,
    deckId,
    mode,
    cardIds: dueCards.map((card) => card.id),
    currentIndex: 0,
    step: 'question',
    startedAt: now,
    correctCount: 0,
    wrongCount: 0,
    timedOutCount: 0,
    boxChangedCount: 0,
  };

  return {
    ok: true,
    session,
    data: {
      ...state,
      activeSession: session,
    },
  };
}

export function getCurrentSessionCard(state: AppData): Flashcard | null {
  const session = state.activeSession;
  if (!session) return null;

  const currentCardId = session.cardIds[session.currentIndex];
  if (currentCardId === undefined) return null;

  return state.cards.find((card) => card.id === currentCardId) ?? null;
}

export function revealSessionAnswer(state: AppData): AppData {
  const session = state.activeSession;
  if (!session || session.step !== 'question') {
    return state;
  }

  return {
    ...state,
    activeSession: {
      ...session,
      step: 'answer',
    },
  };
}

export function buildSessionSummary(
  session: StudySession,
  endedAt: number,
  endedEarly: boolean
): SessionSummary {
  const totalReviewed = session.correctCount + session.wrongCount;
  const successRate =
    totalReviewed === 0 ? 0 : Math.round((session.correctCount / totalReviewed) * 100);

  return {
    deckId: session.deckId,
    mode: session.mode,
    totalReviewed,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    timedOutCount: session.timedOutCount,
    boxChangedCount: session.boxChangedCount,
    successRate,
    durationMs: Math.max(0, endedAt - session.startedAt),
    endedEarly,
  };
}

export interface AnswerOutcome {
  isCorrect: boolean;
  timedOut?: boolean;
}

export type AnswerCardResult =
  | {
      ok: true;
      data: AppData;
      summary: SessionSummary | null;
      cardBefore: Flashcard;
      cardAfter: Flashcard;
    }
  | { ok: false; error: string };

/**
 * Transitions the active session after rating the current card.
 * Enforces state-machine integrity: manual answers require step === 'answer';
 * timed-out answers (Phase 6) may fire from either step.
 */
export function answerCurrentCard(
  state: AppData,
  outcome: AnswerOutcome,
  now: number = Date.now()
): AnswerCardResult {
  const session = state.activeSession;
  if (!session) {
    return { ok: false, error: 'No active study session.' };
  }

  const timedOut = outcome.timedOut === true;
  if (!timedOut && session.step !== 'answer') {
    return { ok: false, error: 'Reveal the answer before rating this card.' };
  }

  const currentCard = getCurrentSessionCard(state);
  if (!currentCard) {
    return { ok: false, error: 'Current flashcard could not be found.' };
  }

  const effectiveCorrect = timedOut ? false : outcome.isCorrect;
  const { updatedCard, boxChanged } = reviewFlashcard(
    currentCard,
    effectiveCorrect,
    state.settings.intervalUnit,
    now
  );

  const nextCards = state.cards.map((card) =>
    card.id === currentCard.id ? updatedCard : card
  );

  const nextSessionCounters: StudySession = {
    ...session,
    correctCount: session.correctCount + (effectiveCorrect ? 1 : 0),
    wrongCount: session.wrongCount + (effectiveCorrect ? 0 : 1),
    timedOutCount: session.timedOutCount + (timedOut ? 1 : 0),
    boxChangedCount: session.boxChangedCount + (boxChanged ? 1 : 0),
  };

  const nextIndex = session.currentIndex + 1;
  const isFinished = nextIndex >= session.cardIds.length;

  if (isFinished) {
    const summary = buildSessionSummary(nextSessionCounters, now, false);
    return {
      ok: true,
      cardBefore: currentCard,
      cardAfter: updatedCard,
      summary,
      data: {
        ...state,
        cards: nextCards,
        activeSession: null,
      },
    };
  }

  return {
    ok: true,
    cardBefore: currentCard,
    cardAfter: updatedCard,
    summary: null,
    data: {
      ...state,
      cards: nextCards,
      activeSession: {
        ...nextSessionCounters,
        currentIndex: nextIndex,
        step: 'question',
      },
    },
  };
}

/**
 * Ends an in-progress session early without modifying any unanswered cards.
 */
export function endStudySessionEarly(
  state: AppData,
  now: number = Date.now()
): { data: AppData; summary: SessionSummary | null } {
  if (!state.activeSession) {
    return { data: state, summary: null };
  }

  const summary = buildSessionSummary(state.activeSession, now, true);
  return {
    summary,
    data: {
      ...state,
      activeSession: null,
    },
  };
}
