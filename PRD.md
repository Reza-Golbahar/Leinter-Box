# Product Requirements Document (PRD) — Leitner Box

## 1. Overview

A fully client-side **Leitner Box** flashcard web application built with React and TypeScript. Users organize flashcards into decks, review due cards using a 5-box spaced-repetition schedule, practice with timed and written quiz modes, and persist all data locally in `localStorage`.

## 2. Core Features & Definition of Done

### 2.1 Decks (`/`)

* Create, rename, and delete decks with non-empty, case-insensitive unique name validation.
* Display total card count and currently due card count per deck.
* Require user confirmation before deleting a deck; deletion cascades to all cards, cloze notes, and any active unfinished session belonging to that deck.
* **Done when:** All CRUD actions validate inputs, cascade cleanly, and survive page reload.

### 2.2 Deck Flashcards & Cloze Cards (`/decks/:deckId`)

* Create, view, edit, and delete standard flashcards (non-empty question and answer).
* New cards start in Box 1 with `nextReviewAt = now` (immediately due).
* Support Cloze deletion cards using `[[...]]` syntax: validate against empty text, zero blanks, empty `[[ ]]`, nested brackets, or unmatched delimiters; generate one independent card per blank.
* Editing a Cloze note preserves the exact `id`, `box`, and `nextReviewAt` of unchanged blanks, adds new Box 1 cards only for new blanks, and deletes only removed blanks.
* **Done when:** Standard and Cloze CRUD work reliably and state-preserving edits retain unchanged card progress.

### 2.3 Study Sessions & Timed Mode (`/study`, `/study/:deckId`)

* Start sessions only when due cards exist (ordered oldest `nextReviewAt` first); otherwise display the nearest upcoming review time.
* Enforce a single unfinished study session across the app.
* Support explicit `question → answer → finished` transitions, early exit (leaving unanswered cards untouched), and immediate persistence after every answer so reloading resumes on the exact card.
* **Timed Mode:** 15-second wall-clock timer per card, 5-second visual warning, automatic wrong submission on timeout, tab-switch accuracy, race-free submission lock, and 15-second reset on reload.
* **Session Summary:** Display correct count, wrong count, success rate, duration, box-changed count, and timed-out count (in timed mode).
* **Bonus — Undo/Redo:** In-memory undo/redo for normal (untimed) sessions only; clears redo on new answer and resets on reload or session completion.
* **Done when:** All normal, timed, reload, and undo/redo edge cases pass without duplicate recordings or invalid states.

### 2.4 All Cards (`/cards`)

* Real-time, case-insensitive search across question and answer text combined with review status filtering (`All`, `Due`, `Not Due`).
* Derived via pure filtering without mutating the source cards array.
* **Done when:** Combining and clearing search + filter never alters stored cards.

### 2.5 Settings & JSON I/O (`/settings`)

* Toggle Leitner intervals between **Standard (Days: 1, 2, 4, 8, 16)** and **Test Mode (Minutes: 1, 2, 4, 8, 16)** with automatic persistence.
* Export all decks, flashcards, and cloze notes to JSON; import JSON through strict all-or-nothing runtime validation so invalid files never modify current data.
* **Done when:** Interval toggle affects scheduling immediately and invalid imports are rejected safely.

### 2.6 Bonus — Written Quiz (`/quiz/:deckId`)

* Standalone practice quiz per deck showing only the question and a text input.
* Trims leading/trailing whitespace when grading, shows immediate feedback, and displays a final mistake review list.
* Strictly read-only: never modifies any card's `box` or `nextReviewAt`.
* **Done when:** Quiz grades accurately and leaves all Leitner metadata untouched.

## 3. Out of Scope

* Backend servers, REST/GraphQL APIs, or external databases.
* User authentication, accounts, or cloud synchronization.
* Third-party animation libraries or unnecessary state-management frameworks.