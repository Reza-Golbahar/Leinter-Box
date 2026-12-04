import { useParams } from 'react-router-dom';

export function StudySessionPage() {
  const { deckId } = useParams<{ deckId?: string }>();

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">Study Session</h1>
      </div>
      <div className="card-surface">
        <p>
          {deckId
            ? `Study session for deck: ${deckId}`
            : 'Select a deck to start or resume a study session.'}
        </p>
      </div>
    </section>
  );
}