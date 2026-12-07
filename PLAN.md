# Lliuraments — Implementation Plan

## Objective
A single-user, no-login web app a teacher runs on their own machine to track project ("pràctica") deliverables for a class. It renders a grid — one row per student, one column per practice — where each cell shows **delivered / late / pending**. The teacher marks a delivery with a date (which then locks the cell), can undo a locked cell only through a confirm dialog, and can add/edit/delete students and practices. The grid also shows per-student tallies (delivered / late / pending) and per-practice delivery % and days remaining until the deadline. Stack: HTML/CSS/JS with **zero dependencies and no build step**, plus a tiny Node server using only `node:http` and `node:fs`.

## Folder structure
```
/
  server.js                 # node:http + node:fs + node:path only; exports createServer(dataFile); serves /api and static files from webs/
  package.json              # "type":"module", scripts: start = "node server.js", test = "node --test"
  data/
    lliuraments.json        # the single data file (created/seeded on first run)
  webs/
    index.html              # the single page
    styles.css              # clean, mobile-first, accessible styling
    main.js                 # thin browser glue: fetch /api, render DOM, wire events (no domain rules)
    lliuraments.js          # pure domain logic (ES module): status derivation, CRUD helpers, aggregation (used by server, page, and tests)
  tests/
    lliuraments.test.mjs    # node:test + node:assert, import ../webs/lliuraments.js
    api.test.mjs            # starts createServer on port 0 with a temp data copy, fetches /api, closes server after
```
Key rule: **all domain logic lives in `webs/lliuraments.js`** as pure functions (no DOM, no `http`). `server.js` and `webs/main.js` both import it, so the same rules are unit-testable with `node --test` and nothing else. File/folder/function names and JSON keys are in English.

## Data model (`data/lliuraments.json`)
```json
{
  "practices":  [{ "id": 1, "title": "Project 1", "dueDate": "2026-02-10" }],
  "students":   [{ "id": 1, "name": "Ada Lovelace", "group": "2A" }],
  "deliveries": [{ "studentId": 1, "practiceId": 1, "date": "2026-02-08" }]
}
```
- `id`s are auto-increment integers (max+1 per list).
- A delivery is keyed by the `(studentId, practiceId)` pair; `date` is `YYYY-MM-DD`.
- **Cell status is derived, never stored:** no delivery → *pending*; `date` ≤ `dueDate` → *delivered*; `date` > `dueDate` → *late*.
- **Locked** = any cell that has a delivery (it can only be changed via the confirm-undo button).

## API (all JSON under `/api`)
- `GET  /api/data` → the whole `{ practices, students, deliveries }` object (the page renders from this).
- `POST /api/students` `{name, group}` → add student.
- `PUT  /api/students/{id}` `{name, group}` → edit student.
- `DELETE /api/students/{id}` → delete student **and cascade-delete that student's deliveries**.
- `POST /api/practices` `{title, dueDate}` → add practice.
- `PUT  /api/practices/{id}` `{title, dueDate}` → edit practice.
- `DELETE /api/practices/{id}` → delete practice **and cascade-delete that practice's deliveries**.
- `PUT  /api/deliveries` `{studentId, practiceId, date}` → mark / change a delivery (the write that locks a cell).
- `DELETE /api/deliveries/{studentId}/{practiceId}` → unmark (the only way to unlock a cell).

Every mutation rewrites `data/lliuraments.json` and returns the updated data. Unknown ids / malformed bodies → `4xx` with a JSON error; the server never trusts client-supplied ids.

## Testing strategy
**Automated (no install, `npm test` → `node --test`, run against `tests/`):**
- `tests/lliuraments.test.mjs`: status derivation (pending vs delivered vs late, boundary `date === dueDate` → delivered, `date === dueDate + 1` → late); per-student aggregation (correct delivered/late/pending counts); per-practice aggregation (delivery % and days remaining); CRUD mutations (integer id auto-increment; delete student/practice cascades; mark/unmark replaces or removes the right pair).
- `tests/api.test.mjs`: starts `createServer` on port 0 with a temporary copy of the data file, makes requests with `fetch`, and closes the server after each test. No test may modify `data/lliuraments.json`.

**Manual review (browser, `npm start` → http://localhost:3000):**
- Visual design quality, mobile/responsive layout, and accessibility (keyboard navigation, visible focus, status conveyed by text/icon and not colour alone, contrast).
- End-to-end CRUD through the UI (add/edit/delete students and practices).
- The **lock** behaviour and the **undo button's confirmation dialog** (the confirm step itself can't be unit-tested).
- That the JSON file persists correctly across a server restart.

## Six features, in build order
1. **Server + read-only grid:** The teacher can start the app with `npm start` and open http://localhost:3000 to see the student × practice table with each cell's delivered/late/pending status and the per-student and per-practice summaries already computed — but with **no way to edit anything yet** (data comes from a seeded `data/lliuraments.json`).
2. **Manage students:** The teacher can add, edit, and delete students (name and group), and the grid re-renders with the new rows (deleting a student also clears that student's deliveries).
3. **Manage practices:** The teacher can add, edit, and delete practices (title and due date), and the grid re-renders with the new columns (deleting a practice also clears its deliveries).
4. **Mark a delivery:** The teacher can click an empty cell, enter the delivery date, and the cell immediately switches to *delivered* or *late* based on that date versus the deadline.
5. **Lock + undo:** Once a delivery is marked the cell is locked (read-only), and the teacher can change or clear it only through an undo button that first shows a confirmation dialog.
6. **Polish for production:** The teacher gets a finished-looking, mobile-friendly, accessible experience — clean styling, per-student delivered/late/pending totals and per-practice delivery % + days-remaining shown clearly, and status readable without relying on colour alone.

## Tasks

1:[done] T01 · Server + read-only grid — `tasks/T01-server-read-only-grid.md`
2:[done] T02 · Manage students — `tasks/T02-manage-students.md` (Depends on: T01)
3:[ready] T03 · Manage practices — `tasks/T03-manage-practices.md` (Depends on: T01)
4:[backlog] T04 · Mark a delivery — `tasks/T04-mark-delivery.md` (Depends on: T02, T03)
5:[backlog] T05 · Lock + undo — `tasks/T05-lock-undo.md` (Depends on: T04)
6:[backlog] T06 · Polish for production — `tasks/T06-polish-production.md` (Depends on: T04, T05)
