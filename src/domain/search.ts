import type { Flashcard } from '../types/models';
import { isCardDue } from './leitner';

export type ReviewStatusFilter = 'all' | 'due' | 'not-due';

export interface CardFilterOptions {
  query: string;
  status: ReviewStatusFilter;
  now?: number;
}

export interface CardStatusCounts {
  all: number;
  due: number;
  notDue: number;
}

export function getCardStatusCounts(
  cards: readonly Flashcard[],
  now: number = Date.now()
): CardStatusCounts {
  let due = 0;
  for (const card of cards) {
    if (isCardDue(card, now)) {
      due += 1;
    }
  }

  return {
    all: cards.length,
    due,
    notDue: cards.length - due,
  };
}

/**
 * Combines real-time case-insensitive question/answer search with review-status filtering.
 * Pure derived selector — never mutates the input array.
 */
export function filterFlashcards(
  cards: readonly Flashcard[],
  options: CardFilterOptions
): Flashcard[] {
  const now = options.now ?? Date.now();
  const normalizedQuery = options.query.trim().toLowerCase();

  return cards.filter((card) => {
    const due = isCardDue(card, now);

    if (options.status === 'due' && !due) {
      return false;
    }
    if (options.status === 'not-due' && due) {
      return false;
    }

    if (normalizedQuery.length === 0) {
      return true;
    }

    return (
      card.question.toLowerCase().includes(normalizedQuery) ||
      card.answer.toLowerCase().includes(normalizedQuery)
    );
  });
}
