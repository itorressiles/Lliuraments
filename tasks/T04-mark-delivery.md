# T04 · Mark a delivery

Depends on: T02, T03

## Goal

The teacher can mark an empty (pending) cell: click it, enter the delivery date, and the cell immediately switches to *delivered* or *late* based on that date versus the practice's due date.

## Context

T01 provides the read-only grid and the status derivation helpers, T02 and T03 add the student and practice CRUD forms. This task adds the delivery-marking endpoint (`PUT /api/deliveries`) and the inline date editor on pending cells. It does not yet restrict editing an already-marked cell: the lock and the undo button are T05.

## Do not

- Do not add the lock or the undo button on already-marked cells (that is T05, including `DELETE /api/deliveries/{studentId}/{practiceId}`).
- Do not add or change student or practice management (that is T02 and T03).
- Do not add any npm dependency.
- Do not modify `data/lliuraments.json` (API tests run against a temporary copy).

## Acceptance criteria

1. **Server:** `PUT /api/deliveries` with body `{ "studentId": <id>, "practiceId": <id>, "date": "YYYY-MM-DD" }` adds a delivery for that pair, or replaces the existing one, and returns 200 with the full updated `{ practices, students, deliveries }`. No new route is needed besides this one. A malformed body — missing `date`, `date` not matching `YYYY-MM-DD`, or a missing `studentId`/`practiceId` — returns 400 with `{ "error": "…" }`. A `studentId` that is not in `students` or a `practiceId` that is not in `practices` returns 404 with `{ "error": "…" }`.

2. **Logic:** `webs/lliuraments.js` exports:
   - `markDelivery(data, { studentId, practiceId, date })` → returns a new `data` object where the delivery for the `(studentId, practiceId)` pair is added (if absent) or replaced (if present). Ids supplied by the client are validated by the server before this function is called; the function itself only writes the pair.

3. **Page:** Each pending cell in the grid contains a text-only button with text "Marca". Clicking it replaces the cell content with a date input (label "Data d'lliurament") and two text-only buttons: "Desa" and "Cancel·la". "Desa" sends `PUT /api/deliveries` with the cell's `studentId`, `practiceId` and the entered date, then re-renders the grid from the server response without a full reload, so the cell now shows "Lliurat" or "Tard" plus the date. "Cancel·la" closes the editor and restores the "Pendent" badge without any request.

4. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers: `markDelivery` adds a delivery when the pair is absent, replaces the existing delivery when the pair is present, and does not mutate the input `data`. `tests/api.test.mjs` covers: `PUT /api/deliveries` with a valid body returns 200 and the updated data (pair added); `PUT /api/deliveries` with an existing pair replaces its date; `PUT /api/deliveries` with a missing or malformed `date` returns 400; `PUT /api/deliveries` with an unknown `studentId` or `practiceId` returns 404.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `markDelivery` (add, replace, no input mutation).
- `tests/api.test.mjs`: integration tests for `PUT /api/deliveries` (valid add and replace, malformed body → 400, unknown ids → 404).
