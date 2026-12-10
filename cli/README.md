# Lliuraments CLI

Minimal command-line app for the Lliuraments data. Requires Node.js 20 or
higher, uses ES modules, and has no dependencies.

## Run

```bash
cd cli
npm start -- "Quantes pràctiques té pendents Ada?"
```

Pass the question as a command-line argument after `--`. The assistant answers
using the available tools (function calling). If no question is given, the
program prints its usage and exits.

## Configuration

Settings live in `cli/settings.env` (loaded automatically by `src/app.js`).
Copy `cli/settings.env.example` to `cli/settings.env` and fill in
`OPENAI_API_KEY` if needed. The real `settings.env` is git-ignored.
