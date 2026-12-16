import type { ReactNode } from 'react';
import type { Flashcard, StudySession } from '../types/models';

interface StudyCardViewProps {
  deckName: string;
  session: StudySession;
  card: Flashcard;
  onRevealAnswer: () => void;
  onAnswer: (isCorrect: boolean) => void;
  onRequestEndEarly: () => void;
  timerSlot?: ReactNode;
  footerSlot?: ReactNode;
}

export function StudyCardView({
  deckName,
  session,
  card,
  onRevealAnswer,
  onAnswer,
  onRequestEndEarly,
  timerSlot,
  footerSlot,
}: StudyCardViewProps) {
  const totalCards = session.cardIds.length;
  const remainingCount = totalCards - session.currentIndex;

  return (
    <div className="study-shell">
      <div className="study-topbar">
        <div>
          <h1 className="page-title">{deckName}</h1>
          <div className="study-stats-bar" style={{ marginTop: 'var(--space-2)' }}>
            <span className="badge badge-neutral">
              Card {session.currentIndex + 1} of {totalCards}
            </span>
            <span className="badge badge-primary">{remainingCount} remaining</span>
            <span className="badge badge-success">{session.correctCount} correct</span>
            <span className="badge badge-warning">{session.wrongCount} wrong</span>
            {session.mode === 'timed' && (
              <span className="badge badge-warning">Timed (15s)</span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onRequestEndEarly}
        >
          End Session
        </button>
      </div>

      {timerSlot}

      <article className="study-card" aria-live="polite">
        <div className="study-card-meta">
          <span className="qa-label" style={{ marginBottom: 0 }}>
            {session.step === 'question' ? 'Question' : 'Question & Answer'}
          </span>
          <span className="badge badge-neutral">Box {card.box}</span>
        </div>

        <p className="study-question-text">{card.question}</p>

        {session.step === 'answer' && (
          <div className="study-answer-panel">
            <div className="qa-label">Answer</div>
            <p className="study-answer-text">{card.answer}</p>
          </div>
        )}

        <div className="study-controls">
          {session.step === 'question' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRevealAnswer}
            >
              Show Answer
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onAnswer(false)}
              >
                Didn&apos;t know
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={() => onAnswer(true)}
              >
                Knew it
              </button>
            </>
          )}
        </div>
      </article>

      {footerSlot}
    </div>
  );
}
