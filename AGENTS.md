# AGENTS.md — OpenCode Harness

This file documents the OpenCode agent harness for the Lliuraments project.

## When to use the task workflow

The task workflow (orchestrator → programmer → reviewer) runs **only** when the user invokes `/next-task` or `/run-tasks`, or explicitly asks to continue task development. `/next-task` implements a single task; `/run-tasks` runs `/next-task` in a loop until no `[ready]` task is left, a cycle fails, or its task limit is reached. For normal prompts (greetings, questions, debugging, explanations), respond normally and do **not** touch the "## Tasks" section of PLAN.md.

## Task system

- Each task is a Markdown file in `tasks/`, one file per task, containing its acceptance criteria.
- The "## Tasks" section of `PLAN.md` is the **single source of truth** for task order and status.
- Statuses: `N:[backlog]`, `N:[ready]`, `N:[in progress]`, `N:[in review]`, `N:[done]`.
- `/next-task` picks the `[ready]` task with the lowest number, implements only that task, verifies every acceptance criterion, marks it `[done]` only when all criteria pass, and commits.
- `/run-tasks [N]` (in `.agents/commands/`) repeats `/next-task` one task per cycle, re-reading PLAN.md before and after each cycle, and stops when no `[ready]` task remains, a cycle fails, or `N` tasks complete (default 10).

## Agents

| Agent | Mode | Role |
|-------|------|------|
| **orchestrator** | primary | Coordinates one task at a time. Reads PLAN.md, delegates to programmer and reviewer, marks the task done, and commits. Edits only PLAN.md (the "## Tasks" section). |
| **programmer** | subagent | Implements exactly one task with small, dependency-free changes. Loads the `project-design` skill when writing HTML or CSS. Never edits PLAN.md or `tasks/*`. |
| **reviewer** | subagent | Reviews changed files, runs `npm test`, checks every acceptance criterion, and reports whether the task can be marked done. Loads the `code-review` skill. Never edits files. |

## Skills

| Skill | Used by | Purpose |
|-------|---------|---------|
| **project-design** | programmer | Design rules for pages (structure, styles, tables, density, accessibility, mobile, responsive). Loaded when writing or modifying HTML/CSS. |
| **code-review** | reviewer | Checklist for reviewing a task (tests, acceptance criteria, regressions, API-only data, server validation, textContent, design compliance, code quality). |

## Project structure

```
/
  server.js                 # Node server (node:http, node:fs, node:path only)
  package.json              # "type":"module", scripts: start, test
  opencode.json             # harness config: default_agent "build", `git push *` requires ask
  .opencode -> .agents      # symlink so OpenCode finds the harness config in .agents/
  .gitignore                # ignores node_modules/, .DS_Store, and *.env
  AGENTS.md                 # this file
  PLAN.md                   # "## Tasks" section is the source of truth for task order/status
  .agents/
    agents/                 # orchestrator.md, programmer.md, reviewer.md (agent mode + permissions)
    commands/               # next-task.md (one task), run-tasks.md (loop of /next-task)
    skills/
      project-design/       # design rules, loaded by the programmer when writing HTML/CSS
      code-review/          # review checklist, loaded by the reviewer
  tasks/                    # one Markdown file per task (T01–T06), each with its acceptance criteria
  data/
    lliuraments.json        # single data file
  webs/
    index.html              # single page
    styles.css              # all styles
    main.js                 # browser DOM glue (fetch, render, events)
    lliuraments.js          # pure domain logic (ES module, used by server + page + tests)
  tests/
    lliuraments.test.mjs    # unit tests for webs/lliuraments.js
    api.test.mjs            # integration tests for the API
  cli/                      # dependency-free function-calling CLI (ES modules, no web server)
    package.json            # "type":"module", script: start -> node ./src/app.js
    README.md               # how to ask a question: npm start -- "question"
    settings.env            # real settings (git-ignored via *.env)
    settings.env.example    # template: OPENAI_BASE_URL, OPENAI_API_KEY, OPENAI_MODEL, TEMPERATURE, MAX_TOKENS
    src/
      app.js                # entry point: loads settings.env, builds messages, runs the function-calling loop
      llm.js                # callModel(messages): POST to OPENAI_BASE_URL with TOOL_DEFINITIONS
      tools.js              # tool functions, TOOLS map, and TOOL_DEFINITIONS schema
```

- The app starts with `npm start` and opens at http://localhost:3000.
- `server.js` exports `createServer(dataFile)` for testing; it only calls `.listen()` when executed directly.
- The page fetches data from `GET /api/data` with `cache: "no-store"`. All mutations go through the API. No data is hardcoded in the front-end.
- No web files are placed at the repository root.
- The `cli/` app is separate from the web server: run it with `cd cli && npm start -- "question"`. It reads `data/lliuraments.json` read-only and calls an OpenAI-compatible model via function calling. It has no tests and is not started during web validation.

## Validation

- Run `npm test` (equivalent to `node --test`) to execute all tests in `tests/`.
- Both the programmer and the reviewer run `npm test`. The reviewer includes the full output in the report.
- A task is only "done" if every test passes.
- No test may modify `data/lliuraments.json`.
- API tests start `createServer` on port 0 with a temporary data copy and close the server after each test.
- Nobody runs `npm start` during validation (it never terminates).

## Language

- All harness files (agents, commands, skills, this AGENTS.md), source code, comments, file/function/variable names, JSON keys, PLAN.md, task files, and commit messages are written in **English**, even when the user writes in Catalan.
- Only user-facing text displayed on the web and README.md are written in **Catalan**.
- Responses to the user are in the user's language.
