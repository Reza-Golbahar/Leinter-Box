import { Link } from 'react-router-dom';
import { formatDuration } from '../domain/format';
import type { SessionSummary } from '../types/models';

interface SessionSummaryViewProps {
  deckName: string;
  summary: SessionSummary;
  onDismiss: () => void;
}

export function SessionSummaryView({
  deckName,
  summary,
  onDismiss,
}: SessionSummaryViewProps) {
  return (
    <div className="study-shell">
      <section className="surface-card page-stack" aria-label="Session summary">
        <div className="page-header">
          <div>
            <h1 className="page-title">Session Summary</h1>
            <p className="page-subtitle">
              {deckName} • {summary.endedEarly ? 'Ended early' : 'Completed'}
              {summary.mode === 'timed' ? ' • Timed Mode' : ''}
            </p>
          </div>
          <span className={`badge ${summary.endedEarly ? 'badge-warning' : 'badge-success'}`}>
            {summary.totalReviewed} {summary.totalReviewed === 1 ? 'card' : 'cards'} reviewed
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
            <span className="summary-metric-label">Success Rate</span>
            <span className="summary-metric-value">{summary.successRate}%</span>
          </div>

          <div className="summary-metric">
            <span className="summary-metric-label">Duration</span>
            <span className="summary-metric-value">{formatDuration(summary.durationMs)}</span>
          </div>

          <div className="summary-metric">
            <span className="summary-metric-label">Box Changed</span>
            <span className="summary-metric-value">{summary.boxChangedCount}</span>
          </div>

          {summary.mode === 'timed' && (
            <div className="summary-metric">
              <span className="summary-metric-label">Timed Out</span>
              <span className="summary-metric-value is-warning">
                {summary.timedOutCount}
              </span>
            </div>
          )}
        </div>

        <div className="action-row">
          <Link to="/" className="btn btn-primary" onClick={onDismiss}>
            Back to Decks
          </Link>
          <Link
            to={`/decks/${summary.deckId}`}
            className="btn btn-secondary"
            onClick={onDismiss}
          >
            View Deck Cards
          </Link>
          <button type="button" className="btn btn-secondary" onClick={onDismiss}>
            Study Another Deck
          </button>
        </div>
      </section>
    </div>
  );
}
