# One-Page Project Checklist (Vite) — Plan

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add task**).
- Check a task off, or delete it.
- Auto-save tasks and their checked state in the browser (`localStorage`, key
  `project-checklist:v1`), so the list survives closing and reopening the page.
- Keep other open tabs in sync through the browser's `storage` event.
- **Export** the list to a JSON file (`project-checklist-YYYY-MM-DD.json`).
- **Import** a previously exported JSON file, replacing the current list after a
  confirmation prompt. Invalid or oversized files are rejected with an inline
  message and leave the current list untouched.
- If saved data is ever unreadable, back it up under
  `project-checklist:v1:backup` and show an error rather than silently discarding it.

### Deliberately out of scope for now

- Editing task text in place
- Filters (All / Active / Done)
- Clear-completed action
- Task counts / remaining totals
- Accounts, cloud sync, or a backend

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and all element IDs |
| `src/main.js` | DOM wiring, rendering, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Styling (single stylesheet, reduced-motion support) |
| `tests/tasks.test.js` | Unit tests for task rules and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `public/robots.txt` | Copied to the build root |
| `package.json` | Scripts and dev dependencies (Vite, Vitest) |
| `.gitignore` | Ignores `node_modules/`, `dist/`, local files |

Generated folders (`node_modules/`, `dist/`) are not edited by hand.

## How to run it

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually <http://localhost:5173>).

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Data conventions

- Stored value: JSON array of `{ id, text, done }` under `project-checklist:v1`.
- Export payload: `{ version: 1, exportedAt, tasks: [{ text, done }] }`.
- Import accepts an exported object or a plain array; task text is trimmed and
  capped at 200 characters, and `done` is coerced to a boolean.
- Imported file size limit: 1 MiB.
- Bump or version the storage key if the task shape changes.

## Status

First version implemented and verified: add/check/delete, reload persistence,
JSON export, validated import with confirmation, and error handling for invalid
files. The pure task and storage rules are covered by unit tests.

## Possible next steps (not scheduled)

- Edit a task in place
- Filters and a remaining-task count
- Clear-completed action
