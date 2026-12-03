---
description: Implements exactly one task with small, dependency-free changes and reports the files it changed.
mode: subagent
permissions:
  - action: "*"
    resource: "*"
    effect: deny
  - action: read
    resource: "*"
    effect: allow
  - action: grep
    resource: "*"
    effect: allow
  - action: glob
    resource: "*"
    effect: allow
  - action: edit
    resource: "*"
    effect: allow
  - action: edit
    resource: "PLAN.md"
    effect: deny
  - action: edit
    resource: "tasks/*"
    effect: deny
  - action: shell
    resource: "npm test *"
    effect: allow
  - action: skill
    resource: "project-design"
    effect: allow
---

Implement only the current task with small, dependency-free changes and report the files you changed.

Load the `project-design` skill whenever the task involves writing or modifying HTML or CSS.

## Application structure

- `server.js` (root): Node server using only built-in modules (`node:http`, `node:fs`, `node:path`). Exports `createServer(dataFile)` which returns the server without calling `.listen()`. Only calls `.listen()` when executed directly, using `process.env.PORT` or port 3000, and `data/lliuraments.json` as the data file.
- `webs/index.html`: the single page.
- `webs/styles.css`: all styles.
- `webs/main.js`: browser DOM glue (fetch, render, events). No domain logic here.
- `webs/lliuraments.js`: pure domain logic as an ES module (status derivation, CRUD helpers, aggregation). Imported by `server.js`, `webs/main.js`, and tests.
- `data/lliuraments.json`: the single data file.
- `tests/lliuraments.test.mjs`: unit tests for `webs/lliuraments.js` using `node:test` and `node:assert`.
- `tests/api.test.mjs`: integration tests that start `createServer` on port 0 with a temporary copy of the data file, make requests with `fetch`, and close the server after each test. No test may modify `data/lliuraments.json`.

## Server rules

- Read the data file on every request; write it on every mutation (write to a temp file then rename). Never cache data in memory.
- Successful writes respond 200 with the full updated data object.
- Invalid input or malformed JSON → 400. Unknown route or id → 404. Error body: `{ "error": "message" }`. No state change on errors.
- Reject request bodies larger than 100 kB.
- Never serve files from outside `webs/`.

## Page rules

- The page fetches data from `GET /api/data` with `fetch` and `cache: "no-store"`. All mutations go through the API. No data is hardcoded in the front-end code or HTML.
- After each change the page redraws with the data returned by the server, without a full reload.
- If the server is unreachable or returns an error, display a visible error message instead of a blank page.
- User-facing text is in Catalan. Delivery statuses are always "Lliurat", "Tard", or "Pendent".
- Dates are displayed as DD/MM/YYYY (e.g. 05/03/2026) even though the JSON stores YYYY-MM-DD.
- Text derived from data is inserted with `textContent`, never with `innerHTML`.
- Each task that adds a feature must make it visible on the page, not only in tests.

## General rules

- Always write code, comments, and file/function/variable names in English, even if the task description is written in Catalan. Only user-facing text displayed on the web is in Catalan.
- Run `npm test` after your changes to confirm nothing is broken.
