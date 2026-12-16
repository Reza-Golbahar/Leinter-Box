import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmModal } from '../components/ConfirmModal';
import { formatDateTime, formatRelativeTime } from '../domain/format';
import { getDueCardsForDeck, isCardDue } from '../domain/leitner';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';
import type { Flashcard } from '../types/models';

export function DeckFlashcardsPage() {
  const { deckId } = useParams();
  const { data, createCard, editCard, removeCard } = useAppState();
  const now = useNow(15_000);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [cardPendingDelete, setCardPendingDelete] = useState<Flashcard | null>(null);

  const deck = deckId ? data.decks.find((item) => item.id === deckId) : undefined;

  if (!deck) {
    return (
      <div className="page-stack">
        <div className="empty-state">
          <h3>Deck not found</h3>
          <p>The deck you are looking for does not exist or has been deleted.</p>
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
  const dueCount = getDueCardsForDeck(data.cards, deck.id, now).length;

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = createCard(deck.id, question, answer);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    setQuestion('');
    setAnswer('');
    setCreateError(null);
  };

  const startEdit = (card: Flashcard) => {
    setEditingCardId(card.id);
    setEditQuestion(card.question);
    setEditAnswer(card.answer);
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingCardId(null);
    setEditQuestion('');
    setEditAnswer('');
    setEditError(null);
  };

  const handleEditSubmit = (event: FormEvent<HTMLFormElement>, cardId: string) => {
    event.preventDefault();
    const result = editCard(cardId, editQuestion, editAnswer);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    cancelEdit();
  };

  const handleConfirmDelete = () => {
    if (!cardPendingDelete) return;
    removeCard(cardPendingDelete.id);
    if (editingCardId === cardPendingDelete.id) {
      cancelEdit();
    }
    setCardPendingDelete(null);
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <Link to="/" className="btn btn-secondary btn-sm" style={{ marginBottom: 'var(--space-2)' }}>
            ← All Decks
          </Link>
          <h1 className="page-title">{deck.name}</h1>
          <p className="page-subtitle">
            {deckCards.length} total • {dueCount} due for review
          </p>
        </div>

        <div className="action-row">
          <Link to={`/study/${deck.id}`} className="btn btn-primary">
            Study Deck
          </Link>
        </div>
      </div>

      <section className="surface-card" aria-label="Add flashcard">
        <h2 style={{ margin: '0 0 var(--space-3)', fontSize: 'var(--text-lg)' }}>
          Add Flashcard
        </h2>
        <form className="form-grid" onSubmit={handleCreate} noValidate>
          <div className="form-row">
            <div className="field">
              <label htmlFor="card-question" className="field-label">
                Question
              </label>
              <textarea
                id="card-question"
                className="textarea"
                placeholder="Enter the question or prompt"
                value={question}
                onChange={(event) => {
                  setQuestion(event.target.value);
                  if (createError) setCreateError(null);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="card-answer" className="field-label">
                Answer
              </label>
              <textarea
                id="card-answer"
                className="textarea"
                placeholder="Enter the expected answer"
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  if (createError) setCreateError(null);
                }}
              />
            </div>
          </div>

          {createError && (
            <p className="form-error" role="alert">
              {createError}
            </p>
          )}

          <div>
            <button type="submit" className="btn btn-primary">
              Add Card
            </button>
          </div>
        </form>
      </section>

      {deckCards.length === 0 ? (
        <div className="empty-state">
          <h3>No flashcards in this deck</h3>
          <p>Add your first card above. New cards start in Box 1 and are immediately due.</p>
        </div>
      ) : (
        <div className="list-stack">
          {deckCards.map((card) => {
            const isEditing = editingCardId === card.id;
            const due = isCardDue(card, now);

            return (
              <article key={card.id} className="surface-card flashcard-item">
                {isEditing ? (
                  <form
                    className="form-grid"
                    onSubmit={(event) => handleEditSubmit(event, card.id)}
                    noValidate
                  >
                    <div className="form-row">
                      <div className="field">
                        <label htmlFor={`edit-q-${card.id}`} className="field-label">
                          Question
                        </label>
                        <textarea
                          id={`edit-q-${card.id}`}
                          className="textarea"
                          value={editQuestion}
                          onChange={(event) => {
                            setEditQuestion(event.target.value);
                            if (editError) setEditError(null);
                          }}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`edit-a-${card.id}`} className="field-label">
                          Answer
                        </label>
                        <textarea
                          id={`edit-a-${card.id}`}
                          className="textarea"
                          value={editAnswer}
                          onChange={(event) => {
                            setEditAnswer(event.target.value);
                            if (editError) setEditError(null);
                          }}
                        />
                      </div>
                    </div>

                    {editError && (
                      <p className="form-error" role="alert">
                        {editError}
                      </p>
                    )}

                    <div className="action-row">
                      <button type="submit" className="btn btn-primary btn-sm">
                        Save Changes
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={cancelEdit}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flashcard-qa">
                      <div>
                        <div className="qa-label">Question</div>
                        <p className="qa-text">{card.question}</p>
                      </div>
                      <div>
                        <div className="qa-label">Answer</div>
                        <p className="qa-text">{card.answer}</p>
                      </div>
                    </div>

                    <div className="page-header">
                      <div className="meta-row">
                        <span className="badge badge-neutral">Box {card.box}</span>
                        <span className={`badge ${due ? 'badge-primary' : 'badge-success'}`}>
                          {due ? 'Due now' : formatRelativeTime(card.nextReviewAt, now)}
                        </span>
                        {!due && (
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                            Next review: {formatDateTime(card.nextReviewAt)}
                          </span>
                        )}
                      </div>

                      <div className="action-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEdit(card)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setCardPendingDelete(card)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={cardPendingDelete !== null}
        title="Delete flashcard?"
        message="This flashcard and its Leitner progress will be permanently removed."
        confirmLabel="Delete Card"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setCardPendingDelete(null)}
      />
    </div>
  );
}
