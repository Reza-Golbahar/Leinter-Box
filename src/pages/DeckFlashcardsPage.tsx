import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClozeForm } from '../components/ClozeForm';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBanner } from '../components/StatusBanner';
import { formatDateTime, formatRelativeTime } from '../domain/format';
import { getDueCardsForDeck, isCardDue } from '../domain/leitner';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';
import type { ClozeNote, Flashcard } from '../types/models';

type CreateTab = 'standard' | 'cloze';

export function DeckFlashcardsPage() {
  const { deckId } = useParams();
  const {
    data,
    createCard,
    editCard,
    removeCard,
    createClozeNote,
    editClozeNote,
    removeClozeNote,
  } = useAppState();
  const now = useNow(15_000);

  const [createTab, setCreateTab] = useState<CreateTab>('standard');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [editingClozeNoteId, setEditingClozeNoteId] = useState<string | null>(null);

  const [cardPendingDelete, setCardPendingDelete] = useState<Flashcard | null>(null);
  const [clozePendingDelete, setClozePendingDelete] = useState<ClozeNote | null>(null);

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
  const deckClozeNotes = data.clozeNotes.filter((note) => note.deckId === deck.id);
  const dueCount = getDueCardsForDeck(data.cards, deck.id, now).length;

  const handleCreateStandard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = createCard(deck.id, question, answer);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    setQuestion('');
    setAnswer('');
    setCreateError(null);
    setFeedbackNotice('Flashcard added to Box 1.');
  };

  const handleCreateCloze = (sourceText: string): { ok: true } | { ok: false; error: string } => {
    const result = createClozeNote(deck.id, sourceText);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    setFeedbackNotice(
      `Created ${result.payload.addedCount} cloze ${
        result.payload.addedCount === 1 ? 'card' : 'cards'
      } in Box 1.`
    );
    return { ok: true };
  };

  const handleEditCloze = (
    noteId: string,
    sourceText: string
  ): { ok: true } | { ok: false; error: string } => {
    const result = editClozeNote(noteId, sourceText);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    setEditingClozeNoteId(null);
    const { keptCount, addedCount, removedCount } = result.payload;
    setFeedbackNotice(
      `Cloze updated: ${keptCount} preserved, ${addedCount} added, ${removedCount} removed.`
    );
    return { ok: true };
  };

  const startEditCard = (card: Flashcard) => {
    if (card.clozeNoteId) {
      setEditingCardId(null);
      setEditingClozeNoteId(card.clozeNoteId);
      return;
    }
    setEditingClozeNoteId(null);
    setEditingCardId(card.id);
    setEditQuestion(card.question);
    setEditAnswer(card.answer);
    setEditError(null);
  };

  const cancelEditCard = () => {
    setEditingCardId(null);
    setEditQuestion('');
    setEditAnswer('');
    setEditError(null);
  };

  const handleEditCardSubmit = (event: FormEvent<HTMLFormElement>, cardId: string) => {
    event.preventDefault();
    const result = editCard(cardId, editQuestion, editAnswer);
    if (!result.ok) {
      setEditError(result.error);
      return;
    }
    cancelEditCard();
  };

  const handleConfirmDeleteCard = () => {
    if (!cardPendingDelete) return;
    removeCard(cardPendingDelete.id);
    if (editingCardId === cardPendingDelete.id) {
      cancelEditCard();
    }
    setCardPendingDelete(null);
  };

  const handleConfirmDeleteCloze = () => {
    if (!clozePendingDelete) return;
    removeClozeNote(clozePendingDelete.id);
    if (editingClozeNoteId === clozePendingDelete.id) {
      setEditingClozeNoteId(null);
    }
    setClozePendingDelete(null);
  };

  const pendingClozeCardCount = clozePendingDelete
    ? deckCards.filter((card) => card.clozeNoteId === clozePendingDelete.id).length
    : 0;

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <Link
            to="/"
            className="btn btn-secondary btn-sm"
            style={{ marginBottom: 'var(--space-2)' }}
          >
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
          {deckCards.length > 0 && (
          <Link to={`/quiz/${deck.id}`} className="btn btn-secondary">
            Written Quiz
          </Link>
          )}
        </div>
      </div>

      {feedbackNotice && (
        <StatusBanner
          variant="success"
          message={feedbackNotice}
          onDismiss={() => setFeedbackNotice(null)}
        />
      )}

      <section className="surface-card page-stack" aria-label="Add flashcard or cloze">
        <div className="page-header">
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>Add Cards</h2>
          <div className="segmented-control" role="tablist" aria-label="Card type">
            <button
              type="button"
              role="tab"
              aria-selected={createTab === 'standard'}
              className={`segmented-btn ${createTab === 'standard' ? 'is-active' : ''}`}
              onClick={() => {
                setCreateTab('standard');
                setCreateError(null);
              }}
            >
              Standard Card
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={createTab === 'cloze'}
              className={`segmented-btn ${createTab === 'cloze' ? 'is-active' : ''}`}
              onClick={() => {
                setCreateTab('cloze');
                setCreateError(null);
              }}
            >
              Cloze Card ([[...]])
            </button>
          </div>
        </div>

        {createTab === 'standard' ? (
          <form className="form-grid" onSubmit={handleCreateStandard} noValidate>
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
        ) : (
          <ClozeForm submitLabel="Create Cloze Cards" onSubmit={handleCreateCloze} />
        )}
      </section>

      {deckClozeNotes.length > 0 && (
        <section className="page-stack" aria-label="Cloze notes">
          <div className="page-header">
            <div>
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
                Cloze Notes ({deckClozeNotes.length})
              </h2>
              <p className="page-subtitle">
                Editing a cloze note preserves the Leitner box and schedule of unchanged blanks.
              </p>
            </div>
          </div>

          <div className="list-stack">
            {deckClozeNotes.map((note) => {
              const noteCards = deckCards.filter((card) => card.clozeNoteId === note.id);
              const isEditing = editingClozeNoteId === note.id;

              return (
                <article key={note.id} className="surface-card flashcard-item">
                  {isEditing ? (
                    <ClozeForm
                      initialText={note.sourceText}
                      existingCards={noteCards}
                      submitLabel="Save Cloze Changes"
                      onSubmit={(nextText) => handleEditCloze(note.id, nextText)}
                      onCancel={() => setEditingClozeNoteId(null)}
                    />
                  ) : (
                    <>
                      <p className="cloze-source-code">{note.sourceText}</p>
                      <div className="page-header">
                        <div className="meta-row">
                          <span className="badge badge-primary">Cloze Note</span>
                          <span className="badge badge-neutral">
                            {noteCards.length} {noteCards.length === 1 ? 'card' : 'cards'}
                          </span>
                        </div>
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setEditingCardId(null);
                              setEditingClozeNoteId(note.id);
                            }}
                          >
                            Edit Cloze
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setClozePendingDelete(note)}
                          >
                            Delete Note
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="page-stack" aria-label="Deck flashcards">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
          Flashcards ({deckCards.length})
        </h2>

        {deckCards.length === 0 ? (
          <div className="empty-state">
            <h3>No flashcards in this deck</h3>
            <p>Add a standard or cloze card above. New cards start in Box 1 and are immediately due.</p>
          </div>
        ) : (
          <div className="list-stack">
            {deckCards.map((card) => {
              const isEditing = editingCardId === card.id;
              const isCloze = card.clozeNoteId !== undefined;
              const due = isCardDue(card, now);

              return (
                <article key={card.id} className="surface-card flashcard-item">
                  {isEditing ? (
                    <form
                      className="form-grid"
                      onSubmit={(event) => handleEditCardSubmit(event, card.id)}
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
                          onClick={cancelEditCard}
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
                          {isCloze && <span className="badge badge-primary">Cloze</span>}
                          <span className={`badge ${due ? 'badge-primary' : 'badge-success'}`}>
                            {due ? 'Due now' : formatRelativeTime(card.nextReviewAt, now)}
                          </span>
                          {!due && (
                            <span
                              style={{
                                fontSize: 'var(--text-xs)',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              Next review: {formatDateTime(card.nextReviewAt)}
                            </span>
                          )}
                        </div>

                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEditCard(card)}
                          >
                            {isCloze ? 'Edit Cloze' : 'Edit'}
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
      </section>

      <ConfirmModal
        open={cardPendingDelete !== null}
        title="Delete flashcard?"
        message="This flashcard and its Leitner progress will be permanently removed."
        confirmLabel="Delete Card"
        danger
        onConfirm={handleConfirmDeleteCard}
        onCancel={() => setCardPendingDelete(null)}
      />

      <ConfirmModal
        open={clozePendingDelete !== null}
        title="Delete cloze note?"
        message={`This will permanently delete this cloze note and its ${pendingClozeCardCount} generated ${
          pendingClozeCardCount === 1 ? 'flashcard' : 'flashcards'
        }.`}
        confirmLabel="Delete Note"
        danger
        onConfirm={handleConfirmDeleteCloze}
        onCancel={() => setClozePendingDelete(null)}
      />
    </div>
  );
}
