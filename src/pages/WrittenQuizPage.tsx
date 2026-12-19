import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  advanceWrittenQuiz,
  createWrittenQuiz,
  getWrittenQuizSummary,
  submitWrittenQuizAnswer,
  type WrittenQuizState,
} from '../domain/writtenQuiz';
import { useAppState } from '../hooks/AppStateContext';
import type { Flashcard } from '../types/models';

interface ActiveQuizRunnerProps {
  deckId: string;
  deckName: string;
  deckCards: Flashcard[];
}

function ActiveQuizRunner({ deckId, deckName, deckCards }: ActiveQuizRunnerProps) {
  const [quiz, setQuiz] = useState<WrittenQuizState>(() =>
    createWrittenQuiz(deckId, deckCards)
  );
  const [typedAnswer, setTypedAnswer] = useState('');

  const summary = getWrittenQuizSummary(quiz);
  const currentCard = quiz.cards[quiz.currentIndex];
  const latestRecord = quiz.records[quiz.records.length - 1];

  const handleRestart = () => {
    setQuiz(createWrittenQuiz(deckId, deckCards));
    setTypedAnswer('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (quiz.phase !== 'answering') return;
    setQuiz((prev) => submitWrittenQuizAnswer(prev, typedAnswer));
  };

  const handleNext = () => {
    if (quiz.phase !== 'feedback') return;
    setQuiz((prev) => advanceWrittenQuiz(prev));
    setTypedAnswer('');
  };

  if (quiz.phase === 'finished') {
    return (
      <div className="study-shell">
        <section className="surface-card page-stack" aria-label="Written quiz summary">
          <div className="page-header">
            <div>
              <h1 className="page-title">Written Quiz Results</h1>
              <p className="page-subtitle">
                {deckName} • Practice only (Leitner boxes and schedules unchanged)
              </p>
            </div>
            <span className="badge badge-neutral">
              {summary.total} {summary.total === 1 ? 'question' : 'questions'}
            </span>
          </div>

          <div className="summary-grid">
            <div className="summary-metric">
              <span className="summary-metric-label">Correct</span>
              <span className="summary-metric-value is-success">{summary.correctCount}</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-label">Wrong</span>
              <span className="summary-metric-value is-danger">{summary.wrongCount}</span>
            </div>
            <div className="summary-metric">
              <span className="summary-metric-label">Score</span>
              <span className="summary-metric-value">{summary.successRate}%</span>
            </div>
          </div>

          {summary.mistakes.length === 0 ? (
            <div className="quiz-feedback is-correct">
              <strong>Perfect score!</strong> You answered every card in this deck accurately.
            </div>
          ) : (
            <div className="page-stack">
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
                Mistakes to Review ({summary.mistakes.length})
              </h2>
              <div className="list-stack">
                {summary.mistakes.map((item, idx) => (
                  <article key={`${item.cardId}-${idx}`} className="mistake-card">
                    <div>
                      <div className="qa-label">Question</div>
                      <p className="qa-text">{item.question}</p>
                    </div>
                    <div className="flashcard-qa">
                      <div>
                        <div className="qa-label">Your Answer</div>
                        <p className="qa-text mistake-user-answer">
                          {item.userAnswer.trim().length > 0 ? item.userAnswer : '(blank)'}
                        </p>
                      </div>
                      <div>
                        <div className="qa-label">Correct Answer</div>
                        <p className="qa-text mistake-correct-answer">
                          {item.expectedAnswer}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="action-row">
            <button type="button" className="btn btn-primary" onClick={handleRestart}>
              Retake Quiz
            </button>
            <Link to={`/decks/${deckId}`} className="btn btn-secondary">
              Back to Deck
            </Link>
            <Link to="/" className="btn btn-secondary">
              All Decks
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!currentCard) {
    return null;
  }

  const isLastCard = quiz.currentIndex + 1 >= quiz.cards.length;

  return (
    <div className="study-shell">
      <div className="study-topbar">
        <div>
          <h1 className="page-title">Written Quiz: {deckName}</h1>
          <div className="study-stats-bar" style={{ marginTop: 'var(--space-2)' }}>
            <span className="badge badge-neutral">
              Question {quiz.currentIndex + 1} of {quiz.cards.length}
            </span>
            <span className="badge badge-success">{summary.correctCount} correct</span>
            <span className="badge badge-warning">{summary.wrongCount} wrong</span>
            <span className="badge badge-primary">Practice Only</span>
          </div>
        </div>

        <Link to={`/decks/${deckId}`} className="btn btn-secondary btn-sm">
          Exit Quiz
        </Link>
      </div>

      <article className="study-card" aria-live="polite">
        <div className="study-card-meta">
          <span className="qa-label" style={{ marginBottom: 0 }}>
            Question
          </span>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
            Leading/trailing spaces are ignored
          </span>
        </div>

        <p className="study-question-text">{currentCard.question}</p>

        {quiz.phase === 'answering' ? (
          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="written-quiz-answer" className="field-label">
                Your answer
              </label>
              <input
                id="written-quiz-answer"
                type="text"
                className="input"
                placeholder="Type your answer and press Enter..."
                value={typedAnswer}
                onChange={(event) => setTypedAnswer(event.target.value)}
                autoFocus
              />
            </div>

            <div className="study-controls">
              <button type="submit" className="btn btn-primary">
                Check Answer
              </button>
            </div>
          </form>
        ) : (
          latestRecord && (
            <div className="page-stack">
              <div
                className={`quiz-feedback ${
                  latestRecord.isCorrect ? 'is-correct' : 'is-wrong'
                }`}
              >
                <strong>{latestRecord.isCorrect ? 'Correct!' : 'Incorrect'}</strong>
                <div className="flashcard-qa" style={{ marginTop: 'var(--space-2)' }}>
                  <div>
                    <div className="qa-label">Your Answer</div>
                    <p className="qa-text">
                      {latestRecord.userAnswer.trim().length > 0
                        ? latestRecord.userAnswer
                        : '(blank)'}
                    </p>
                  </div>
                  <div>
                    <div className="qa-label">Expected Answer</div>
                    <p className="qa-text">{latestRecord.expectedAnswer}</p>
                  </div>
                </div>
              </div>

              <div className="study-controls">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  autoFocus
                >
                  {isLastCard ? 'View Quiz Summary' : 'Next Question'}
                </button>
              </div>
            </div>
          )
        )}
      </article>
    </div>
  );
}

export function WrittenQuizPage() {
  const { deckId } = useParams();
  const { data } = useAppState();

  const deck = deckId ? data.decks.find((item) => item.id === deckId) : undefined;

  if (!deck) {
    return (
      <div className="study-shell">
        <div className="empty-state">
          <h3>Deck not found</h3>
          <p>This deck does not exist or has been deleted.</p>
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

  if (deckCards.length === 0) {
    return (
      <div className="study-shell">
        <div className="empty-state">
          <h3>No flashcards to quiz</h3>
          <p>Add at least one flashcard to &ldquo;{deck.name}&rdquo; to start a written quiz.</p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <Link to={`/decks/${deck.id}`} className="btn btn-primary">
              Add Flashcards
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ActiveQuizRunner
      key={deck.id}
      deckId={deck.id}
      deckName={deck.name}
      deckCards={deckCards}
    />
  );
}
