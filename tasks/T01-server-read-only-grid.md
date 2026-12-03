# T01 · Server + read-only grid

Depends on: —

## Goal

Start the app with `npm start` and open http://localhost:3000 to see a student × practice grid showing each cell's delivered/late/pending status and per-student and per-practice summaries. No editing is possible yet; data comes from a seeded `data/lliuraments.json`.

## Context

This is the foundation task. It creates the server, the shared logic module, the page shell, and the test infrastructure. All later tasks build on top of this.

## Do not

- Do not add any editing capability (add/edit/delete students or practices belongs to T02 and T03; mark/unmark deliveries belongs to T04 and T05).
- Do not add any npm dependency.
- Do not modify `data/lliuraments.json` (seed it manually for this task).

## Acceptance criteria

1. **Server:** `server.js` exports `createServer(dataFile)` that returns an `http.Server` without calling `.listen()`. When executed directly it calls `.listen()` on `process.env.PORT || 3000` with `data/lliuraments.json`. `GET /api/data` returns 200 with the full `{ practices, students, deliveries }` object read from the data file on every request. Unknown `/api/*` routes return 404 with `{ "error": "Not found" }`. Requests whose resolved path escapes `webs/` return 404. Static files under `webs/` are served with the correct `Content-Type`.

2. **Logic:** `webs/lliuraments.js` exports:
   - `getStatus(delivery, practice)` → `"delivered"` | `"late"` | `"pending"`. `delivery` is `{ date }` or `null`; `practice` is `{ dueDate }`. Returns `"pending"` when `delivery` is null; `"delivered"` when `delivery.date <= practice.dueDate`; `"late"` otherwise.
   - `getStudentCounts(studentId, practices, deliveries)` → `{ delivered, late, pending }` (integer counts across all practices for that student).
   - `getPracticeSummary(practiceId, students, deliveries)` → `{ delivered, total, percent, daysRemaining }`. `percent` is an integer 0–100. `daysRemaining` is the number of days from today to `dueDate` (negative = overdue, 0 = due today).

3. **Page:** `webs/index.html` loads `webs/main.js` which fetches `GET /api/data` with `cache: "no-store"` and renders a `<table>` with one `<tr>` per student and one `<td>` per practice. Each cell shows the status text ("Lliurat", "Tard" or "Pendent"). A per-student summary column shows the delivered/late/pending counts. A per-practice summary row shows the delivery percentage and days remaining. If the fetch fails, the page shows the message "Error en carregar les dades." in place of the table. No editing controls are present.

4. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers: `getStatus` for pending/delivered/late including the boundary `date === dueDate` (delivered) and `date === dueDate + 1` (late); `getStudentCounts` with a mixed row; `getPracticeSummary` with correct percent and daysRemaining. `tests/api.test.mjs` covers: `GET /api/data` returns 200 with the full object; unknown `/api/*` route returns 404 with `{ "error": "Not found" }`.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `getStatus`, `getStudentCounts`, `getPracticeSummary`.
- `tests/api.test.mjs`: integration tests for `GET /api/data` (200 + full object) and unknown route (404).
