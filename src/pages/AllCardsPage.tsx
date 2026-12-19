import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTime, formatRelativeTime } from '../domain/format';
import { isCardDue } from '../domain/leitner';
import {
  filterFlashcards,
  getCardStatusCounts,
  type ReviewStatusFilter,
} from '../domain/search';
import { useAppState } from '../hooks/AppStateContext';
import { useNow } from '../hooks/useNow';

const FILTER_OPTIONS: ReadonlyArray<{ value: ReviewStatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'due', label: 'Due' },
  { value: 'not-due', label: 'Not Due' },
];

export function AllCardsPage() {
  const { data } = useAppState();
  const now = useNow(15_000);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all');

  const deckNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const deck of data.decks) {
      map.set(deck.id, deck.name);
    }
    return map;
  }, [data.decks]);

    const searchMatchedCards = useMemo(
    () => filterFlashcards(data.cards, { query: searchQuery, status: 'all', now }),
    [data.cards, searchQuery, now]
  );

  const statusCounts = useMemo(
    () => getCardStatusCounts(searchMatchedCards, now),
    [searchMatchedCards, now]
  );


  const filteredCards = useMemo(
    () =>
      filterFlashcards(data.cards, {
        query: searchQuery,
        status: statusFilter,
        now,
      }),
    [data.cards, searchQuery, statusFilter, now]
  );

  const hasActiveFilter = searchQuery.trim().length > 0 || statusFilter !== 'all';

  const getOptionCount = (value: ReviewStatusFilter): number => {
    if (value === 'due') return statusCounts.due;
    if (value === 'not-due') return statusCounts.notDue;
    return statusCounts.all;
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">All Cards</h1>
          <p className="page-subtitle">
            Search across questions and answers and filter by review status.
          </p>
        </div>
        <span className="badge badge-neutral">
          Showing {filteredCards.length} of {data.cards.length}
        </span>
      </div>

      <section className="surface-card filter-toolbar" aria-label="Search and filter flashcards">
        <div className="field search-field">
          <label htmlFor="all-cards-search" className="field-label">
            Search question or answer
          </label>
          <div className="search-input-row">
            <input
              id="all-cards-search"
              type="search"
              className="input"
              placeholder="Type to search (case-insensitive)..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetFilters}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="filter-status-group">
          <span className="field-label">Review status</span>
          <div className="segmented-control" role="group" aria-label="Filter by review status">
            {FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={statusFilter === option.value}
                className={`segmented-btn ${
                  statusFilter === option.value ? 'is-active' : ''
                }`}
                onClick={() => setStatusFilter(option.value)}
              >
                {option.label} ({getOptionCount(option.value)})
              </button>
            ))}
          </div>
        </div>
      </section>

      {data.cards.length === 0 ? (
        <div className="empty-state">
          <h3>No flashcards yet</h3>
          <p>Create a deck and add flashcards to see and search them here.</p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <Link to="/" className="btn btn-primary">
              Go to Decks
            </Link>
          </div>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="empty-state">
          <h3>No matching flashcards</h3>
          <p>
            No cards match your current search query and review status filter. Your saved
            cards are untouched.
          </p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <button type="button" className="btn btn-secondary" onClick={resetFilters}>
              Reset Search &amp; Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="list-stack">
          {filteredCards.map((card) => {
            const due = isCardDue(card, now);
            const deckName = deckNameById.get(card.deckId) ?? 'Unknown Deck';

            return (
              <article key={card.id} className="surface-card flashcard-item">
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
                    <Link to={`/decks/${card.deckId}`} className="badge badge-neutral badge-link">
                      Deck: {deckName}
                    </Link>
                    <span className="badge badge-neutral">Box {card.box}</span>
                    {card.clozeNoteId !== undefined && (
                      <span className="badge badge-primary">Cloze</span>
                    )}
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

                  <Link to={`/decks/${card.deckId}`} className="btn btn-secondary btn-sm">
                    Open Deck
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
