# T03 · Manage practices

Depends on: T01

## Goal

The teacher can add, edit, and delete practices (title and due date). The grid re-renders with the new columns after each change. Deleting a practice also removes its deliveries.

## Context

T01 provides the server, the grid, and the read-only data flow. This task adds the practice CRUD endpoints and the form UI that calls them.

## Do not

- Do not add delivery marking or lock/undo (that is T04 and T05).
- Do not add student management (that is T02).
- Do not add any npm dependency.

## Acceptance criteria

1. **Server:** `POST /api/practices` with body `{ "title": "…", "dueDate": "YYYY-MM-DD" }` creates a practice with an auto-increment id and returns 200 with the full updated `{ practices, students, deliveries }`. `PUT /api/practices/{id}` with body `{ "title": "…", "dueDate": "YYYY-MM-DD" }` updates the practice and returns 200 with the full updated data. `DELETE /api/practices/{id}` removes the practice and all deliveries whose `practiceId` matches, then returns 200 with the full updated data. A missing or empty `title` field, or an invalid `dueDate` format, returns 400 with `{ "error": "…" }`. A non-existent `id` in PUT or DELETE returns 404 with `{ "error": "…" }`.

2. **Logic:** `webs/lliuraments.js` exports:
   - `addPractice(data, { title, dueDate })` → returns a new `data` object with the practice appended (id = max existing practice id + 1).
   - `updatePractice(data, id, { title, dueDate })` → returns a new `data` object with the practice updated, or returns `data` unchanged if `id` is not found.
   - `deletePractice(data, id)` → returns a new `data` object with the practice removed and all deliveries with that `practiceId` removed, or returns `data` unchanged if `id` is not found.

3. **Page:** Below the student form (or below the grid if no student form exists), `webs/index.html` shows a form with label "Afegir pràctica", a text input for the title (label "Títol"), a date input for the due date (label "Data límit"), and a submit button with text "Afegeix". Each column header in the grid has two text-only buttons: "Edita" and "Esborra". Clicking "Edita" pre-fills the form with the practice's current values and changes the submit button text to "Actualitza". Clicking "Esborra" shows a `confirm()` dialog with the text `Segur que voleu esborar la pràctica <títol>?`; if confirmed, the practice and its deliveries are deleted and the grid re-renders. After any successful mutation the page re-renders the grid from the server response without a full reload.

4. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers: `addPractice` assigns the next id and does not mutate the input; `updatePractice` changes the correct practice; `deletePractice` removes the practice and cascades deliveries. `tests/api.test.mjs` covers: `POST /api/practices` with valid body returns 200 and the updated data; `POST /api/practices` with empty title returns 400; `POST /api/practices` with invalid `dueDate` returns 400; `PUT /api/practices/999` returns 404; `DELETE /api/practices/{id}` removes the practice and its deliveries.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `addPractice`, `updatePractice`, `deletePractice` (including cascade).
- `tests/api.test.mjs`: integration tests for `POST /api/practices`, `PUT /api/practices/{id}`, `DELETE /api/practices/{id}` (valid and invalid inputs).
