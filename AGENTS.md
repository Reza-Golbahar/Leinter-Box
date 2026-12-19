# AGENTS.md — Development Guidelines

## 1. Project Commands

* **Install dependencies:** `pnpm install`
* **Development server:** `pnpm dev`
* **Type-check:** `pnpm exec tsc --noEmit`
* **Production build:** `pnpm build`
* **Lint:** `pnpm lint`

## 2. Architecture & Coding Rules

* **Pure Domain Layer (`src/domain/`):** All Leitner scheduling, Cloze parsing/diffing, study session state transitions, timer math, search filtering, undo/redo history, and written quiz logic must remain framework-agnostic with **zero React or DOM imports**.
* **Strict TypeScript:** `strict: true` and `noUncheckedIndexedAccess: true` are enabled.
* **Prohibitions:**
  * Never use `as any`, `@ts-ignore`, or `@ts-expect-error`.
  * Never add backend calls or external APIs; all persistence is client-side `localStorage`.
  * Never mutate source state arrays (e.g., when sorting due cards or filtering on the All Cards page).
  * Never add external libraries without a clear justification documented in the report.
  * Never block user interactions on CSS animation completion; always respect `prefers-reduced-motion`.
* **Persistence & Validation:**
  * `localStorage` loading must be fault-tolerant (salvage valid records, skip corrupted ones, show a non-blocking warning).
  * JSON import must be strict all-or-nothing (reject invalid files without touching existing state).

## 3. Recurring Agent Mistakes & Fixes Log

1. **Stale closures & timer resets in Timed Mode:** Passing changing state directly into `useEffect` caused the 15s countdown to restart when clicking "Show Answer".
   * *Fix:* Key the timer strictly on `${session.id}:${session.currentIndex}` and read latest app state through a ref.
2. **Double-submission race between click and timeout:** Clicking an answer button right as the 15s timer expired could trigger `answerCurrentCard` twice.
   * *Fix:* Added a synchronous `submittedStepKeyRef` lock checked before dispatching any outcome.
3. **Orphaned session card IDs after deleting a card or editing a Cloze note:** Deleting a card that belonged to an active study session left dangling IDs in `activeSession.cardIds`.
   * *Fix:* Added shared `pruneCardsFromSession` helper in `src/domain/collection.ts` used by both card deletion and Cloze edits.