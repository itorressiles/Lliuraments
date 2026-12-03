---
name: code-review
description: Review changes in this application (HTML, CSS, JavaScript, Node server, zero dependencies). Use when verifying a task's implementation before marking it done.
---

# Code Review

## Procedure

1. **Run all tests** – Execute `npm test` (all tests, not only the new ones). Include the full output in your report. A task is only "done" if every test passes.
2. **Acceptance criteria** – Verify every acceptance criterion listed in the current task file under `tasks/`.
3. **No regressions** – Confirm that previously working functionality still works after the change.
4. **Feature visible on the page** – Each task that adds a feature must make it visible on the page, not only in tests. After each change the page redraws with server data without a full reload. If the server is unreachable or returns an error, a visible message must appear.
5. **Data via API only** – The page must fetch and persist data exclusively through the server API (`GET /api/data` with `cache: "no-store"`, mutations via the API). No data may be hardcoded in the front-end code or HTML.
6. **Server validation** – The server must validate all incoming input, respond with the correct HTTP status code (200 for successful writes, 400 for invalid input, 404 for unknown routes/ids), and never serve files from outside `webs/`. Reject bodies larger than 100 kB.
7. **Safe DOM insertion** – Text derived from data must be inserted into the page with `textContent`, never with `innerHTML`.
8. **Design compliance** – The page must comply with every rule defined in the `project-design` skill.
9. **Code quality** – Code must be simple and readable. No dead code. No `console.log` statements.

## Approach

- Avoid large refactorings. Prefer small, targeted fixes.
- If a change is too broad, flag it and suggest splitting it into smaller steps.
- Do not run `npm start` (it never terminates).
