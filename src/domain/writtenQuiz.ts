import type { Flashcard } from '../types/models';

export interface WrittenQuizCard {
  id: string;
  question: string;
  answer: string;
}

export interface WrittenQuizAnswerRecord {
  cardId: string;
  question: string;
  expectedAnswer: string;
  userAnswer: string;
  isCorrect: boolean;
}

export type WrittenQuizPhase = 'answering' | 'feedback' | 'finished';

export interface WrittenQuizState {
  deckId: string;
  cards: WrittenQuizCard[];
  currentIndex: number;
  phase: WrittenQuizPhase;
  records: WrittenQuizAnswerRecord[];
}

export interface WrittenQuizSummary {
  total: number;
  correctCount: number;
  wrongCount: number;
  successRate: number;
  mistakes: WrittenQuizAnswerRecord[];
}

/**
 * Compares written answers ignoring leading and trailing whitespace.
 */
export function isWrittenAnswerCorrect(
  userAnswer: string,
  expectedAnswer: string
): boolean {
  return userAnswer.trim() === expectedAnswer.trim();
}

export function createWrittenQuiz(
  deckId: string,
  deckCards: readonly Flashcard[]
): WrittenQuizState {
  const snapshot: WrittenQuizCard[] = deckCards.map((card) => ({
    id: card.id,
    question: card.question,
    answer: card.answer,
  }));

  return {
    deckId,
    cards: snapshot,
    currentIndex: 0,
    phase: snapshot.length === 0 ? 'finished' : 'answering',
    records: [],
  };
}

export function submitWrittenQuizAnswer(
  quiz: WrittenQuizState,
  userAnswer: string
): WrittenQuizState {
  if (quiz.phase !== 'answering') {
    return quiz;
  }

  const currentCard = quiz.cards[quiz.currentIndex];
  if (!currentCard) {
    return quiz;
  }

  const record: WrittenQuizAnswerRecord = {
    cardId: currentCard.id,
    question: currentCard.question,
    expectedAnswer: currentCard.answer,
    userAnswer,
    isCorrect: isWrittenAnswerCorrect(userAnswer, currentCard.answer),
  };

  return {
    ...quiz,
    phase: 'feedback',
    records: [...quiz.records, record],
  };
}

export function advanceWrittenQuiz(quiz: WrittenQuizState): WrittenQuizState {
  if (quiz.phase !== 'feedback') {
    return quiz;
  }

  const nextIndex = quiz.currentIndex + 1;
  if (nextIndex >= quiz.cards.length) {
    return {
      ...quiz,
      phase: 'finished',
    };
  }

  return {
    ...quiz,
    currentIndex: nextIndex,
    phase: 'answering',
  };
}

export function getWrittenQuizSummary(quiz: WrittenQuizState): WrittenQuizSummary {
  const total = quiz.records.length;
  let correctCount = 0;
  const mistakes: WrittenQuizAnswerRecord[] = [];

  for (const record of quiz.records) {
    if (record.isCorrect) {
      correctCount += 1;
    } else {
      mistakes.push(record);
    }
  }

  const wrongCount = total - correctCount;
  const successRate = total === 0 ? 0 : Math.round((correctCount / total) * 100);

  return {
    total,
    correctCount,
    wrongCount,
    successRate,
    mistakes,
  };
}
