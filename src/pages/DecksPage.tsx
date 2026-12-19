import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { getDueCardsForDeck } from '../domain/leitner';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';
import type { Deck } from '../types/models';

export function DecksPage() {
  const { data, createDeck, editDeckName, removeDeck } = useAppState();
  const now = useNow(15_000);

  const [newDeckName, setNewDeckName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [deckPendingDelete, setDeckPendingDelete] = useState<Deck | null>(null);

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = createDeck(newDeckName);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    setNewDeckName('');
    setCreateError(null);
  };

  const startRename = (deck: Deck) => {
    setEditingDeckId(deck.id);
    setEditingName(deck.name);
    setEditError(null);
  };

  const cancelRename = () => {
    setEditingDeckId(null);
    setEditingName('');
    setEditError(null);
  };

  const handleRenameSubmit = (event: FormEvent<HTMLFormElement>, deckId: string) => {
    event.preventDefault();
    const result = editDeckName(deckId, editingName);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    cancelRename();
  };

  const handleConfirmDelete = () => {
    if (!deckPendingDelete) return;
    removeDeck(deckPendingDelete.id);
    if (editingDeckId === deckPendingDelete.id) {
      cancelRename();
    }
    setDeckPendingDelete(null);
  };

  const pendingDeleteCardCount = deckPendingDelete
    ? data.cards.filter((card) => card.deckId === deckPendingDelete.id).length
    : 0;
  const pendingDeleteHasActiveSession =
    deckPendingDelete !== null && data.activeSession?.deckId === deckPendingDelete.id;

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Decks</h1>
          <p className="page-subtitle">
            Organize your flashcards into decks and track due reviews.
          </p>
        </div>
        {data.activeSession && (
          <Link to="/study" className="btn btn-primary">
            Resume Active Session
          </Link>
        )}
      </div>

      <section className="surface-card" aria-label="Create deck">
        <form className="form-grid" onSubmit={handleCreate} noValidate>
          <div className="form-row">
            <div className="field">
              <label htmlFor="new-deck-name" className="field-label">
                New deck name
              </label>
              <input
                id="new-deck-name"
                type="text"
                className="input"
                placeholder="e.g., Web Programming, Vocabulary, Algorithms"
                value={newDeckName}
                onChange={(event) => {
                  setNewDeckName(event.target.value);
                  if (createError) setCreateError(null);
                }}
              />
            </div>
            <div style={{ alignSelf: 'flex-end' }}>
              <button type="submit" className="btn btn-primary">
                Add Deck
              </button>
            </div>
          </div>
          {createError && (
            <p className="form-error" role="alert">
              {createError}
            </p>
          )}
        </form>
      </section>

      {data.decks.length === 0 ? (
        <div className="empty-state">
          <h3>No decks yet</h3>
          <p>Create your first deck above to start adding flashcards.</p>
        </div>
      ) : (
        <div className="card-grid">
          {data.decks.map((deck) => {
            const totalCount = data.cards.filter((card) => card.deckId === deck.id).length;
            const dueCount = getDueCardsForDeck(data.cards, deck.id, now).length;
            const isEditing = editingDeckId === deck.id;

            return (
              <article key={deck.id} className="surface-card deck-card">
                {isEditing ? (
                  <form
                    className="form-grid"
                    onSubmit={(event) => handleRenameSubmit(event, deck.id)}
                    noValidate
                  >
                    <label htmlFor={`rename-deck-${deck.id}`} className="field-label">
                      Rename deck
                    </label>
                    <input
                      id={`rename-deck-${deck.id}`}
                      type="text"
                      className="input"
                      value={editingName}
                      onChange={(event) => {
                        setEditingName(event.target.value);
                        if (editError) setEditError(null);
                      }}
                      autoFocus
                    />
                    {editError && (
                      <p className="form-error" role="alert">
                        {editError}
                      </p>
                    )}
                    <div className="action-row">
                      <button type="submit" className="btn btn-primary btn-sm">
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={cancelRename}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <div className="deck-card-header">
                        <h2 className="deck-name">{deck.name}</h2>
                      </div>
                      <div className="meta-row" style={{ marginTop: 'var(--space-3)' }}>
                        <span className="badge badge-neutral">
                          {totalCount} {totalCount === 1 ? 'card' : 'cards'}
                        </span>
                        <span
                          className={`badge ${dueCount > 0 ? 'badge-primary' : 'badge-success'}`}
                        >
                          {dueCount} due
                        </span>
                      </div>
                    </div>

                    <div className="action-row">
                      <Link to={`/decks/${deck.id}`} className="btn btn-secondary btn-sm">
                        Cards
                      </Link>
                      <Link to={`/study/${deck.id}`} className="btn btn-primary btn-sm">
                        Study
                      </Link>
                      {totalCount > 0 && (
                      <Link to={`/quiz/${deck.id}`} className="btn btn-secondary btn-sm">
                      Quiz
                      </Link>
                      )}

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startRename(deck)}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setDeckPendingDelete(deck)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={deckPendingDelete !== null}
        title={`Delete "${deckPendingDelete?.name ?? ''}"?`}
        message={
          `This will permanently delete this deck and its ${pendingDeleteCardCount} ` +
          `${pendingDeleteCardCount === 1 ? 'flashcard' : 'flashcards'}` +
          `${pendingDeleteHasActiveSession ? ', as well as its active unfinished study session' : ''}. ` +
          'This action cannot be undone.'
        }
        confirmLabel="Delete Deck"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeckPendingDelete(null)}
      />
    </div>
  );
}
