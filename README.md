# Leitner Box — Flashcard & Spaced Repetition App

A client-side Leitner Box web application built with **React**, **TypeScript**, and **Vite** for the Web Programming course (Sharif University of Technology, Fall 1405).

## Features

* **Deck & Flashcard Management:** Full CRUD with form validation, cascade deletion with confirmation modals, and automatic `localStorage` persistence.
* **5-Box Leitner Engine:** Pure spaced-repetition scheduling (`1, 2, 4, 8, 16` days) plus a **Minute-Based Test Mode** in Settings.
* **Study Sessions:** Explicit `question → answer → finished` state machine, single unfinished session enforcement, mid-session reload recovery, and detailed session summaries.
* **Timed Mode (15s):** Wall-clock deadline countdown resilient to browser tab switching, 5-second visual warning, and race-free submission locking.
* **Cloze Deletion (`[[...]]`):** Syntax parser/validator generating independent per-blank flashcards with a state-preserving LCS diff engine on edits.
* **All Cards Search & Filter:** Real-time, case-insensitive search combined with review status filters (`All`, `Due`, `Not Due`).
* **JSON Backup & Restore:** Export decks/cards to JSON and import with strict all-or-nothing schema validation.
* **Bonus Features:** In-memory **Undo/Redo** for normal study sessions and a read-only **Written Quiz** mode with mistake review.

## Getting Started

```bash
pnpm install
pnpm dev
```

## Verification Commands

```bash
pnpm exec tsc --noEmit
pnpm build
```

## Project Structure

```text
src/
├── types/        # Core TypeScript interfaces (Deck, Flashcard, ClozeNote, StudySession, Settings)
├── domain/       # Pure, framework-agnostic business logic (Leitner, Cloze, Session, Timer, Search, Quiz)
├── storage/      # Resilient localStorage persistence, manual type guards, and JSON I/O
├── hooks/        # Thin React adapters (AppStateContext, useStudyTimer, useNow)
├── components/   # Reusable UI primitives and styles (Layout, ConfirmModal, StudyCardView, ClozeForm)
├── pages/        # Route views (Decks, DeckFlashcards, StudySession, AllCards, Settings, WrittenQuiz)
└── styles/       # Design tokens (tokens.css) and global base styles
```