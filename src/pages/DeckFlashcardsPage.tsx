import { Link, useParams } from 'react-router-dom';

export function DeckFlashcardsPage() {
  const { deckId } = useParams<{ deckId: string }>();

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">Deck Flashcards</h1>
        <Link to="/">Back to Decks</Link>
      </div>
      <div className="card-surface">
        <p>Flashcards for deck: {deckId ?? 'Unknown'}</p>
      </div>
    </section>
  );
}