export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export type IntervalUnit = 'days' | 'minutes';

export type SessionMode = 'normal' | 'timed';

export type ActiveSessionStep = 'question' | 'answer';

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface ClozeNote {
  id: string;
  deckId: string;
  sourceText: string;
  createdAt: number;
  updatedAt: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
  updatedAt: number;
  clozeNoteId?: string;
  clozeIndex?: number;
}

export interface StudySession {
  id: string;
  deckId: string;
  mode: SessionMode;
  cardIds: string[];
  currentIndex: number;
  step: ActiveSessionStep;
  startedAt: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  boxChangedCount: number;
}

export interface SessionSummary {
  deckId: string;
  mode: SessionMode;
  totalReviewed: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  boxChangedCount: number;
  successRate: number;
  durationMs: number;
  endedEarly: boolean;
}

export interface Settings {
  intervalUnit: IntervalUnit;
}

export interface AppData {
  version: 1;
  decks: Deck[];
  cards: Flashcard[];
  clozeNotes: ClozeNote[];
  activeSession: StudySession | null;
  settings: Settings;
}

export interface ExportPayload {
  version: 1;
  exportedAt: number;
  decks: Deck[];
  cards: Flashcard[];
  clozeNotes: ClozeNote[];
}
