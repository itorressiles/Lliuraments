# T02 · Manage students

Depends on: T01

## Goal

The teacher can add, edit, and delete students (name and group). The grid re-renders with the new rows after each change. Deleting a student also removes that student's deliveries.

## Context

T01 provides the server, the grid, and the read-only data flow. This task adds the student CRUD endpoints and the form UI that calls them.

## Do not

- Do not add practice management (that is T03).
- Do not add delivery marking or lock/undo (that is T04 and T05).
- Do not add any npm dependency.

## Acceptance criteria

1. **Server:** `POST /api/students` with body `{ "name": "…", "group": "…" }` creates a student with an auto-increment id and returns 200 with the full updated `{ practices, students, deliveries }`. `PUT /api/students/{id}` with body `{ "name": "…", "group": "…" }` updates the student and returns 200 with the full updated data. `DELETE /api/students/{id}` removes the student and all deliveries whose `studentId` matches, then returns 200 with the full updated data. A missing or empty `name` field returns 400 with `{ "error": "…" }`. A non-existent `id` in PUT or DELETE returns 404 with `{ "error": "…" }`.

2. **Logic:** `webs/lliuraments.js` exports:
   - `addStudent(data, { name, group })` → returns a new `data` object with the student appended (id = max existing student id + 1).
   - `updateStudent(data, id, { name, group })` → returns a new `data` object with the student updated, or returns `data` unchanged if `id` is not found.
   - `deleteStudent(data, id)` → returns a new `data` object with the student removed and all deliveries with that `studentId` removed, or returns `data` unchanged if `id` is not found.

3. **Page:** Below the grid, `webs/index.html` shows a form with label "Afegir alumne", a text input for the name (label "Nom"), a text input for the group (label "Grup"), and a submit button with text "Afegeix". Each existing row in the grid has two text-only buttons next to the student name: "Edita" and "Esborra". Clicking "Edita" pre-fills the form with the student's current values and changes the submit button text to "Actualitza". Clicking "Esborra" shows a `confirm()` dialog with the text `Segur que voleu esborar l'alumne <nom>?`; if confirmed, the student and their deliveries are deleted and the grid re-renders. After any successful mutation the page re-renders the grid from the server response without a full reload.

4. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers: `addStudent` assigns the next id and does not mutate the input; `updateStudent` changes the correct student; `deleteStudent` removes the student and cascades deliveries. `tests/api.test.mjs` covers: `POST /api/students` with valid body returns 200 and the updated data; `POST /api/students` with empty name returns 400; `PUT /api/students/999` returns 404; `DELETE /api/students/{id}` removes the student and their deliveries.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `addStudent`, `updateStudent`, `deleteStudent` (including cascade).
- `tests/api.test.mjs`: integration tests for `POST /api/students`, `PUT /api/students/{id}`, `DELETE /api/students/{id}` (valid and invalid inputs).
