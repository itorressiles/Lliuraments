# T06 · Polish for production

Depends on: T04, T05

## Goal

The teacher gets a finished-looking, mobile-friendly, accessible experience: clean styling, the per-student delivered/late/pending totals and the per-practice delivery % + days remaining shown clearly, and status readable without relying on colour alone.

## Context

T01–T05 deliver the full feature set (grid, student and practice CRUD, delivery marking, lock + undo). This task polishes what exists: it may restructure `webs/index.html`, `webs/styles.css` and `webs/main.js`, but it adds no new API routes and no new domain rules. The page must stay usable on a phone (the grid reflows into one card per student below 700 px) and usable by keyboard and screen-reader users.

## Do not

- Do not add, remove or change any `/api` route or its behaviour (the API is complete after T05).
- Do not change the behaviour of `getStatus`, `getStudentCounts`, `getPracticeSummary`, `addStudent`, `updateStudent`, `deleteStudent`, `addPractice`, `updatePractice`, `deletePractice`, `markDelivery` or `unmarkDelivery` (only `daysText` may be added to `webs/lliuraments.js`).
- Do not add any npm dependency, framework or build step.
- Do not modify `data/lliuraments.json`.

## Acceptance criteria

1. **Server:** No new route is needed in this task: `server.js` keeps exactly the routes from T01–T05 (`GET /api/data`, the student/practice/delivery routes) with unchanged status codes and JSON bodies. Static files under `webs/` keep being served with the correct `Content-Type`.

2. **Logic:** `webs/lliuraments.js` exports one new pure helper, `daysText(daysRemaining)` → the Catalan phrase describing the time left until the due date: `"lliurament avui"` when `daysRemaining` is 0, `"queda 1 dia"` when 1, `"queden N dies"` when N > 1, `"en retard 1 dia"` when −1, `"en retard N dies"` when N < −1. `webs/main.js` imports it instead of keeping its own private copy, so the same rules are unit-testable. No other export is added or changed.

3. **Page:** The grid keeps the header "Taula de lliuraments". Each cell always shows its status as text — "Lliurat", "Tard" or "Pendent" — never as colour alone; the per-student summary column shows the delivered/late/pending counts and the per-practice summary row shows the delivery percentage and days remaining (e.g. "33% · queden 14 dies"). Below 700 px the grid reflows into one card per student: each cell shows the practice title as a text label next to its status, and the table never scrolls horizontally. Every interactive element (the "Marca" and "Desmarca" buttons, the date editors, the "Edita"/"Esborra" buttons, the form buttons "Afegeix"/"Actualitza") is a native `<button>` or `<input>` reachable by keyboard with a visible focus ring, and the page keeps working with the keyboard only.

4. **Tests:** `npm test` passes with every test written by T01–T05 still green (no regressions). `tests/lliuraments.test.mjs` adds unit tests for `daysText`: 0 → "lliurament avui", 1 → "queda 1 dia", N > 1 → "queden N dies", −1 → "en retard 1 dia", N < −1 → "en retard N dies". `tests/api.test.mjs` adds no new endpoint tests (there is no new route); it keeps passing against the temporary data copy.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `daysText` (all five branches), plus every test from T01–T05 still passing.
- `tests/api.test.mjs`: unchanged endpoint coverage, still green against the temporary data copy.
