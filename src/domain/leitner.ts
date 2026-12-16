import type { BoxNumber, Flashcard, IntervalUnit } from '../types/models';

export const LEITNER_INTERVALS: Record<BoxNumber, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * 60_000;

export function getIntervalDurationMs(box: BoxNumber, unit: IntervalUnit): number {
  const multiplier = unit === 'minutes' ? MS_PER_MINUTE : MS_PER_DAY;
  return LEITNER_INTERVALS[box] * multiplier;
}

export function getNextBox(currentBox: BoxNumber, isCorrect: boolean): BoxNumber {
  if (!isCorrect) {
    return 1;
  }

  switch (currentBox) {
    case 1:
      return 2;
    case 2:
      return 3;
    case 3:
      return 4;
    case 4:
      return 5;
    case 5:
      return 5;
  }
}

export function calculateNextReviewAt(
  newBox: BoxNumber,
  unit: IntervalUnit,
  now: number
): number {
  return now + getIntervalDurationMs(newBox, unit);
}

export interface ReviewResult {
  updatedCard: Flashcard;
  boxChanged: boolean;
}

export function reviewFlashcard(
  card: Flashcard,
  isCorrect: boolean,
  unit: IntervalUnit,
  now: number = Date.now()
): ReviewResult {
  const nextBox = getNextBox(card.box, isCorrect);
  const nextReviewAt = calculateNextReviewAt(nextBox, unit, now);

  return {
    updatedCard: {
      ...card,
      box: nextBox,
      nextReviewAt,
      updatedAt: now,
    },
    boxChanged: nextBox !== card.box,
  };
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

/**
 * Returns due cards for a deck sorted oldest nextReviewAt first.
 * Never mutates the input array.
 */
export function getDueCardsForDeck(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now()
): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && isCardDue(card, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt || a.createdAt - b.createdAt);
}

/**
 * Returns the earliest upcoming review timestamp for a deck when zero cards are due,
 * or null if the deck has no cards.
 */
export function getNearestNextReviewAt(
  cards: readonly Flashcard[],
  deckId: string,
  now: number = Date.now()
): number | null {
  let nearest: number | null = null;

  for (const card of cards) {
    if (card.deckId !== deckId) continue;
    if (card.nextReviewAt <= now) return card.nextReviewAt;
    if (nearest === null || card.nextReviewAt < nearest) {
      nearest = card.nextReviewAt;
    }
  }

  return nearest;
}

export interface CreateFlashcardParams {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  now?: number;
  clozeNoteId?: string;
  clozeIndex?: number;
}

export function createFlashcard(params: CreateFlashcardParams): Flashcard {
  const now = params.now ?? Date.now();
  const card: Flashcard = {
    id: params.id,
    deckId: params.deckId,
    question: params.question.trim(),
    answer: params.answer.trim(),
    box: 1,
    nextReviewAt: now,
    createdAt: now,
    updatedAt: now,
  };

  if (params.clozeNoteId !== undefined) {
    card.clozeNoteId = params.clozeNoteId;
  }
  if (params.clozeIndex !== undefined) {
    card.clozeIndex = params.clozeIndex;
  }

  return card;
}
