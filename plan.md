# One-Page Project Checklist (Vite) — Plan

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add task**). Blank
  submissions and tasks beyond the 1,000-task limit are rejected with an inline
  error that is announced to assistive technology.
- Check a task off, or delete it. Add and delete results are announced through
  the status live region.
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
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Styling (single stylesheet, ≥3:1 control borders, reduced-motion support) |
| `tests/tasks.test.js` | Unit tests for task rules, add validation, and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `public/robots.txt` | Copied to the build root |
| `public/404.html` | Static not-found page, copied to the build root |
| `vite.config.js` | Preview-only hardening: real 404s, security headers, asset caching |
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
- Task limit: `MAX_TASKS` (1,000); additions are blocked before state changes.
- Bump or version the storage key if the task shape changes.

## Accessibility and preview hardening

- The input and secondary buttons use `--control-border` / `--control-border-hover`
  (≥3:1 contrast); lighter `--border` is decorative only.
- `autofocus` was removed so initial focus stays on the document and the first
  Tab reaches the task input.
- `npm run preview` serves real 404s, sends CSP and security headers, caches
  `/assets/*` immutably, and serves HTML with `no-cache`.
- `vite preview` is not a production server. The production host must mirror
  the 404, header, and caching rules; HSTS should be enabled only over HTTPS.

## Status

Implemented and verified in the app:

- Add/check/delete, reload persistence, JSON export, and validated import with
  confirmation.
- Blank and over-limit task validation with `aria-invalid` and announced error
  messages; add/delete success statuses never overwrite storage failures.
- Keyboard flow verified on the preview build; no console errors, exceptions,
  or CSP violations.
- `npm test` passes all 44 unit tests; `npm run build` succeeds.

Still pending before production:

- Determine the production origin and hosting platform.
- Add canonical link, `public/sitemap.xml`, and the `Sitemap:` line in
  `robots.txt` once the origin is known.
- Mirror preview 404/security-header/cache behavior on the production host;
  enable HSTS only over HTTPS.
- Complete manual screen-reader and real-device checks.

## Possible next steps (not scheduled)

- Edit a task in place
- Filters and a remaining-task count
- Clear-completed action
