# T05 · Lock + undo

Depends on: T04

## Goal

Once a delivery is marked the cell is locked (read-only). The teacher can change or clear a marked cell only through an undo button that first shows a confirmation dialog.

## Context

T04 added the date editor on pending cells and `PUT /api/deliveries`. This task turns marked cells into locked cells: the inline editor is no longer directly editable and can only be reopened through the undo button, after the confirmation dialog is accepted. Clearing goes through the new `DELETE /api/deliveries/{studentId}/{practiceId}` route; changing reuses `PUT /api/deliveries`.

## Do not

- Do not add student or practice management (that is T02 and T03).
- Do not change the marking flow for pending cells (that is T04).
- Do not add any npm dependency.
- Do not modify `data/lliuraments.json` (API tests run against a temporary copy).

## Acceptance criteria

1. **Server:** `DELETE /api/deliveries/{studentId}/{practiceId}` removes the delivery for that pair and returns 200 with the full updated `{ practices, students, deliveries }`. When the pair has no delivery, it returns 404 with `{ "error": "…" }`. No other new route is needed: changing a locked cell reuses `PUT /api/deliveries` from T04, which keeps returning 400 for a malformed body and 404 for an unknown `studentId`/`practiceId`.

2. **Logic:** `webs/lliuraments.js` exports:
   - `unmarkDelivery(data, { studentId, practiceId })` → returns a new `data` object with the delivery for that `(studentId, practiceId)` pair removed, or returns `data` unchanged if the pair has no delivery.

3. **Page:** A marked cell is locked: it shows the status badge ("Lliurat" or "Tard"), the delivery date, and a text-only button with text "Desmarca"; there is no other way to edit the cell. Clicking "Desmarca" shows a `confirm()` dialog with the text `Segur que voleu desmarcar l'lliurament d'<nom> a <títol>?` (with the student's name and the practice's title). If the teacher cancels, nothing changes. If the teacher confirms, the cell becomes editable again and shows a date input pre-filled with the current date and two text-only buttons: "Desa" (sends `PUT /api/deliveries` with the new date) and "Esborra" (sends `DELETE /api/deliveries/{studentId}/{practiceId}`). After either request the grid re-renders from the server response without a full reload, so the cell shows its new status or "Pendent" again.

4. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers: `unmarkDelivery` removes the delivery of an existing pair, returns `data` unchanged for a pair without a delivery, and does not mutate the input `data`. `tests/api.test.mjs` covers: `DELETE /api/deliveries/{studentId}/{practiceId}` on an existing pair returns 200 and the updated data without that delivery; `DELETE /api/deliveries/{studentId}/{practiceId}` on a pair without a delivery returns 404 with `{ "error": "…" }`; `PUT /api/deliveries` on an existing pair (the change path) returns 200 with the replaced date.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `unmarkDelivery` (remove, unchanged when absent, no input mutation).
- `tests/api.test.mjs`: integration tests for `DELETE /api/deliveries/{studentId}/{practiceId}` (remove → 200, missing pair → 404) and for `PUT /api/deliveries` on an existing pair (change path → 200).
