import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { SessionSummaryView } from '../components/SessionSummaryView';
import { StatusBanner } from '../components/StatusBanner';
import { StudyCardView } from '../components/StudyCardView';
import { StudyTimerBar } from '../components/StudyTimerBar';
import { formatDateTime, formatRelativeTime } from '../domain/format';
import { generateId } from '../domain/id';
import { getDueCardsForDeck, getNearestNextReviewAt } from '../domain/leitner';
import {
  applyRedo,
  applyUndo,
  createEmptyHistory,
  pushHistoryEntry,
  type StudyHistoryState,
} from '../domain/sessionHistory';
import {
  answerCurrentCard,
  endStudySessionEarly,
  getCurrentSessionCard,
  revealSessionAnswer,
  startStudySession,
  type AnswerOutcome,
} from '../domain/studySession';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';
import { useStudyTimer } from '../hooks/useStudyTimer';
import type { Deck, SessionMode, SessionSummary } from '../types/models';

function buildStepKey(sessionId: string, cardIndex: number): string {
  return `${sessionId}:${cardIndex}`;
}

function findDeckName(decks: readonly Deck[], id: string): string {
  return decks.find((deck) => deck.id === id)?.name ?? 'Unknown Deck';
}

export function StudySessionPage() {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const { data, updateData } = useAppState();
  const now = useNow(10_000);

  const [completedSummary, setCompletedSummary] = useState<{
    summary: SessionSummary;
    deckName: string;
  } | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  // In-memory Undo/Redo stacks keyed to the active session ID
  const [historyState, setHistoryState] = useState<{
    sessionId: string | null;
    history: StudyHistoryState;
  }>(() => ({
    sessionId: null,
    history: createEmptyHistory(),
  }));

  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const submittedStepKeyRef = useRef<string | null>(null);

  const activeSession = data.activeSession;
  const activeSessionId = activeSession?.id ?? null;
  const isConflictView =
    activeSession !== null && deckId !== undefined && deckId !== activeSession.deckId;
  const currentCard = activeSession ? getCurrentSessionCard(data) : null;

  const currentStepKey = activeSession
    ? buildStepKey(activeSession.id, activeSession.currentIndex)
    : 'idle';

  const history =
    activeSessionId !== null && historyState.sessionId === activeSessionId
      ? historyState.history
      : createEmptyHistory();

  // Release step lock after React commits navigation to a different card index
  useEffect(() => {
    submittedStepKeyRef.current = null;
  }, [currentStepKey]);

  const isTimedCardActive =
    activeSession !== null &&
    activeSession.mode === 'timed' &&
    !isConflictView &&
    currentCard !== null;

  const submitCardOutcome = useCallback(
    (expectedStepKey: string, outcome: AnswerOutcome) => {
      if (submittedStepKeyRef.current === expectedStepKey) {
        return;
      }

      const currentData = dataRef.current;
      const sessionBefore = currentData.activeSession;
      if (!sessionBefore) return;

      const actualStepKey = buildStepKey(sessionBefore.id, sessionBefore.currentIndex);
      if (actualStepKey !== expectedStepKey) {
        return;
      }

      const result = answerCurrentCard(currentData, outcome);
      if (!result.ok) {
        setSessionError(result.error);
        return;
      }

      submittedStepKeyRef.current = expectedStepKey;
      setSessionError(null);

      if (result.summary) {
        setConfirmEndOpen(false);
        setHistoryState({ sessionId: null, history: createEmptyHistory() });
        setCompletedSummary({
          summary: result.summary,
          deckName: findDeckName(currentData.decks, result.summary.deckId),
        });
      } else if (
        sessionBefore.mode === 'normal' &&
        result.data.activeSession !== null
      ) {
        const sessionAfter = result.data.activeSession;
        setHistoryState((prev) => {
          const baseHistory =
            prev.sessionId === sessionBefore.id ? prev.history : createEmptyHistory();
          return {
            sessionId: sessionBefore.id,
            history: pushHistoryEntry(baseHistory, {
              cardBefore: result.cardBefore,
              cardAfter: result.cardAfter,
              sessionBefore,
              sessionAfter,
            }),
          };
        });
      }

      updateData(() => result.data);
    },
    [updateData]
  );

  const handleTimeout = useCallback(
    (expiredKey: string) => {
      submitCardOutcome(expiredKey, { isCorrect: false, timedOut: true });
    },
    [submitCardOutcome]
  );

  const timer = useStudyTimer({
    enabled: isTimedCardActive,
    resetKey: currentStepKey,
    onExpire: handleTimeout,
  });

  const handleStartSession = useCallback(
    (targetDeckId: string, mode: SessionMode) => {
      setSessionError(null);
      const result = startStudySession(data, targetDeckId, mode, generateId());

      if (!result.ok) {
        if (result.reason === 'no_due_cards') {
          setSessionError('No cards are currently due in this deck.');
        } else if (result.reason === 'active_session_exists') {
          setSessionError('Finish or end your active study session before starting a new one.');
        } else {
          setSessionError('Selected deck could not be found.');
        }
        return;
      }

      submittedStepKeyRef.current = null;
      setHistoryState({
        sessionId: result.session.id,
        history: createEmptyHistory(),
      });
      setCompletedSummary(null);
      updateData(() => result.data);
    },
    [data, updateData]
  );

  const handleRevealAnswer = () => {
    setSessionError(null);
    updateData((prev) => revealSessionAnswer(prev));
  };

  const handleManualAnswer = (isCorrect: boolean) => {
    if (!activeSession) return;
    submitCardOutcome(buildStepKey(activeSession.id, activeSession.currentIndex), {
      isCorrect,
      timedOut: false,
    });
  };

  const handleUndo = () => {
    const result = applyUndo(data, history);
    if (!result.ok) return;

    submittedStepKeyRef.current = null;
    setSessionError(null);
    setHistoryState({
      sessionId: activeSessionId,
      history: result.history,
    });
    updateData(() => result.data);
  };

  const handleRedo = () => {
    const result = applyRedo(data, history);
    if (!result.ok) return;

    submittedStepKeyRef.current = null;
    setSessionError(null);
    setHistoryState({
      sessionId: activeSessionId,
      history: result.history,
    });
    updateData(() => result.data);
  };

  const handleConfirmEndEarly = () => {
    const result = endStudySessionEarly(data);
    setConfirmEndOpen(false);
    setSessionError(null);
    submittedStepKeyRef.current = null;
    setHistoryState({ sessionId: null, history: createEmptyHistory() });

    if (result.summary) {
      setCompletedSummary({
        summary: result.summary,
        deckName: findDeckName(data.decks, result.summary.deckId),
      });
    }
    updateData(() => result.data);
  };

  // 1. Finished / Ended Early Summary View
  if (completedSummary && !activeSession) {
    return (
      <SessionSummaryView
        deckName={completedSummary.deckName}
        summary={completedSummary.summary}
        onDismiss={() => {
          setCompletedSummary(null);
          if (deckId) {
            navigate('/study', { replace: true });
          }
        }}
      />
    );
  }

  // 2. Active Session Exists
  if (activeSession) {
    const activeDeckName = findDeckName(data.decks, activeSession.deckId);

    if (isConflictView && deckId) {
      const requestedDeckName = findDeckName(data.decks, deckId);
      return (
        <div className="study-shell">
          <section className="surface-card page-stack">
            <h1 className="page-title">Unfinished Session in Progress</h1>
            <p className="page-subtitle">
              Only one unfinished study session is allowed at a time. You currently have an
              active {activeSession.mode === 'timed' ? 'timed ' : ''}session for{' '}
              <strong>{activeDeckName}</strong> (card {activeSession.currentIndex + 1} of{' '}
              {activeSession.cardIds.length}).
            </p>
            <p className="page-subtitle">
              Resume your current session, or end it early before starting{' '}
              <strong>{requestedDeckName}</strong>. Unanswered cards will remain unchanged.
            </p>
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(`/study/${activeSession.deckId}`)}
              >
                Resume &ldquo;{activeDeckName}&rdquo;
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setConfirmEndOpen(true)}
              >
                End Active Session
              </button>
            </div>
          </section>

          <ConfirmModal
            open={confirmEndOpen}
            title="End active session early?"
            message="Cards you have already answered keep their updated progress. Remaining unanswered cards will not be changed."
            confirmLabel="End Session"
            danger
            onConfirm={handleConfirmEndEarly}
            onCancel={() => setConfirmEndOpen(false)}
          />
        </div>
      );
    }

    if (!currentCard) {
      return (
        <div className="study-shell">
          <div className="empty-state">
            <h3>Session card unavailable</h3>
            <p>The current card in this session no longer exists.</p>
            <div style={{ marginTop: 'var(--space-4)' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmEndEarly}
              >
                Finish Session
              </button>
            </div>
          </div>
        </div>
      );
    }

    const canUndo =
      activeSession.mode === 'normal' && history.undoStack.length > 0;
    const canRedo =
      activeSession.mode === 'normal' && history.redoStack.length > 0;

    return (
      <div className="page-stack">
        {sessionError && (
          <div className="study-shell" style={{ width: '100%' }}>
            <StatusBanner
              variant="danger"
              message={sessionError}
              onDismiss={() => setSessionError(null)}
            />
          </div>
        )}

        <StudyCardView
          deckName={activeDeckName}
          session={activeSession}
          card={currentCard}
          onRevealAnswer={handleRevealAnswer}
          onAnswer={handleManualAnswer}
          onRequestEndEarly={() => setConfirmEndOpen(true)}
          timerSlot={
            activeSession.mode === 'timed' ? <StudyTimerBar timer={timer} /> : undefined
          }
          footerSlot={
            <div className="history-bar" aria-label="Session history controls">
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!canUndo}
                  onClick={handleUndo}
                >
                  ↶ Undo
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!canRedo}
                  onClick={handleRedo}
                >
                  ↷ Redo
                </button>
              </div>
              <span className="history-hint">
                {activeSession.mode === 'timed'
                  ? 'Undo / Redo is disabled in Timed Mode.'
                  : `${history.undoStack.length} undoable • ${history.redoStack.length} redoable`}
              </span>
            </div>
          }
        />

        <ConfirmModal
          open={confirmEndOpen}
          title="End study session early?"
          message="Your answered cards are already saved. Unanswered cards will remain untouched and stay due for later."
          confirmLabel="End Session"
          danger
          onConfirm={handleConfirmEndEarly}
          onCancel={() => setConfirmEndOpen(false)}
        />
      </div>
    );
  }

  // 3. No Active Session: Specific Deck Selected (/study/:deckId)
  if (deckId) {
    const deck = data.decks.find((item) => item.id === deckId);
    if (!deck) {
      return (
        <div className="study-shell">
          <div className="empty-state">
            <h3>Deck not found</h3>
            <p>This deck does not exist or was deleted.</p>
            <div style={{ marginTop: 'var(--space-4)' }}>
              <Link to="/" className="btn btn-primary">
                Back to Decks
              </Link>
            </div>
          </div>
        </div>
      );
    }

    const deckCards = data.cards.filter((card) => card.deckId === deck.id);
    const dueCards = getDueCardsForDeck(data.cards, deck.id, now);
    const nearestReviewAt = getNearestNextReviewAt(data.cards, deck.id, now);

    return (
      <div className="study-shell">
        {sessionError && (
          <StatusBanner
            variant="warning"
            message={sessionError}
            onDismiss={() => setSessionError(null)}
          />
        )}

        <section className="surface-card page-stack">
          <div className="page-header">
            <div>
              <Link
                to="/"
                className="btn btn-secondary btn-sm"
                style={{ marginBottom: 'var(--space-2)' }}
              >
                ← All Decks
              </Link>
              <h1 className="page-title">Study: {deck.name}</h1>
              <p className="page-subtitle">
                {deckCards.length} total • {dueCards.length} due now • Interval mode:{' '}
                {data.settings.intervalUnit === 'minutes' ? 'Test (Minutes)' : 'Standard (Days)'}
              </p>
            </div>
          </div>

          {deckCards.length === 0 ? (
            <div className="empty-state">
              <h3>This deck has no flashcards</h3>
              <p>Add flashcards to this deck before starting a study session.</p>
              <div style={{ marginTop: 'var(--space-4)' }}>
                <Link to={`/decks/${deck.id}`} className="btn btn-primary">
                  Add Flashcards
                </Link>
              </div>
            </div>
          ) : dueCards.length === 0 ? (
            <div className="empty-state">
              <h3>No cards due right now</h3>
              {nearestReviewAt !== null && (
                <p>
                  Nearest upcoming review: <strong>{formatRelativeTime(nearestReviewAt, now)}</strong>{' '}
                  ({formatDateTime(nearestReviewAt)})
                </p>
              )}
              <div
                className="action-row"
                style={{ justifyContent: 'center', marginTop: 'var(--space-4)' }}
              >
                <Link to={`/quiz/${deck.id}`} className="btn btn-secondary">
                  Written Quiz (Practice)
                </Link>
                <Link to={`/decks/${deck.id}`} className="btn btn-secondary">
                  Manage Cards
                </Link>
                <Link to="/study" className="btn btn-primary">
                  Choose Another Deck
                </Link>
              </div>
            </div>
          ) : (
            <div className="action-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleStartSession(deck.id, 'normal')}
              >
                Start Normal Session ({dueCards.length} due)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleStartSession(deck.id, 'timed')}
              >
                Start Timed Mode (15s/card)
              </button>
              <Link to={`/quiz/${deck.id}`} className="btn btn-secondary">
                Written Quiz
              </Link>
              <Link to={`/decks/${deck.id}`} className="btn btn-secondary">
                Edit Cards
              </Link>
            </div>
          )}
        </section>
      </div>
    );
  }

  // 4. No Active Session & No Deck Selected (/study)
  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Study Sessions</h1>
          <p className="page-subtitle">
            Pick a deck with due cards to start a normal or 15-second timed review session.
          </p>
        </div>
      </div>

      {sessionError && (
        <StatusBanner
          variant="warning"
          message={sessionError}
          onDismiss={() => setSessionError(null)}
        />
      )}

      {data.decks.length === 0 ? (
        <div className="empty-state">
          <h3>No decks available</h3>
          <p>Create a deck and add flashcards before starting a study session.</p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <Link to="/" className="btn btn-primary">
              Go to Decks
            </Link>
          </div>
        </div>
      ) : (
        <div className="card-grid">
          {data.decks.map((deck) => {
            const totalCount = data.cards.filter((card) => card.deckId === deck.id).length;
            const dueCount = getDueCardsForDeck(data.cards, deck.id, now).length;
            const nearestReviewAt =
              dueCount === 0 ? getNearestNextReviewAt(data.cards, deck.id, now) : null;

            return (
              <article key={deck.id} className="surface-card deck-card">
                <div>
                  <h2 className="deck-name">{deck.name}</h2>
                  <div className="meta-row" style={{ marginTop: 'var(--space-3)' }}>
                    <span className="badge badge-neutral">{totalCount} total</span>
                    <span className={`badge ${dueCount > 0 ? 'badge-primary' : 'badge-success'}`}>
                      {dueCount} due
                    </span>
                  </div>
                  {dueCount === 0 && nearestReviewAt !== null && (
                    <p className="page-subtitle" style={{ marginTop: 'var(--space-2)' }}>
                      Next review: {formatRelativeTime(nearestReviewAt, now)} (
                      {formatDateTime(nearestReviewAt)})
                    </p>
                  )}
                </div>

                <div className="action-row">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={dueCount === 0}
                    onClick={() => handleStartSession(deck.id, 'normal')}
                  >
                    Normal
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={dueCount === 0}
                    onClick={() => handleStartSession(deck.id, 'timed')}
                  >
                    Timed (15s)
                  </button>
                  {totalCount > 0 && (
                    <Link to={`/quiz/${deck.id}`} className="btn btn-secondary btn-sm">
                      Quiz
                    </Link>
                  )}
                  <Link to={`/decks/${deck.id}`} className="btn btn-secondary btn-sm">
                    Cards
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
