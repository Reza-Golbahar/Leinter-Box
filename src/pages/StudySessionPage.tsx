import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { SessionSummaryView } from '../components/SessionSummaryView';
import { StatusBanner } from '../components/StatusBanner';
import { StudyCardView } from '../components/StudyCardView';
import { formatDateTime, formatRelativeTime } from '../domain/format';
import { generateId } from '../domain/id';
import { getDueCardsForDeck, getNearestNextReviewAt } from '../domain/leitner';
import {
  answerCurrentCard,
  endStudySessionEarly,
  getCurrentSessionCard,
  revealSessionAnswer,
  startStudySession,
} from '../domain/studySession';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';
import type { SessionMode, SessionSummary } from '../types/models';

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

  const activeSession = data.activeSession;

  const getDeckName = (id: string): string =>
    data.decks.find((deck) => deck.id === id)?.name ?? 'Unknown Deck';

  const handleStartSession = (targetDeckId: string, mode: SessionMode = 'normal') => {
    setSessionError(null);
    const result = startStudySession(data, targetDeckId, mode, generateId(), Date.now());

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

    setCompletedSummary(null);
    updateData(() => result.data);
  };

  const handleRevealAnswer = () => {
    setSessionError(null);
    updateData((prev) => revealSessionAnswer(prev));
  };

  const handleAnswer = (isCorrect: boolean) => {
    setSessionError(null);
    const result = answerCurrentCard(data, { isCorrect }, Date.now());
    if (!result.ok) {
      setSessionError(result.error);
      return;
    }

    if (result.summary) {
      setCompletedSummary({
        summary: result.summary,
        deckName: getDeckName(result.summary.deckId),
      });
    }
    updateData(() => result.data);
  };

  const handleConfirmEndEarly = () => {
    const result = endStudySessionEarly(data, Date.now());
    setConfirmEndOpen(false);
    setSessionError(null);

    if (result.summary) {
      setCompletedSummary({
        summary: result.summary,
        deckName: getDeckName(result.summary.deckId),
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
    const activeDeckName = getDeckName(activeSession.deckId);

    // Enforce single unfinished session rule if user tries to open a different deck
    if (deckId && deckId !== activeSession.deckId) {
      const requestedDeckName = getDeckName(deckId);
      return (
        <div className="study-shell">
          <section className="surface-card page-stack">
            <h1 className="page-title">Unfinished Session in Progress</h1>
            <p className="page-subtitle">
              Only one unfinished study session is allowed at a time. You currently have an
              active session for <strong>{activeDeckName}</strong> (card{' '}
              {activeSession.currentIndex + 1} of {activeSession.cardIds.length}).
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

    const currentCard = getCurrentSessionCard(data);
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
          onAnswer={handleAnswer}
          onRequestEndEarly={() => setConfirmEndOpen(true)}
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
              <div className="action-row" style={{ justifyContent: 'center', marginTop: 'var(--space-4)' }}>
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
                Start Study Session ({dueCards.length} due)
              </button>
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
            Pick a deck with due cards to start reviewing in Leitner order (oldest due first).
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
                    Start Session
                  </button>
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
