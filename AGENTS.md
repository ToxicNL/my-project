# AGENTS.md

Small vanilla-JS + Vite single-page app ("Project Checklist"): add/check/delete
tasks persisted in `localStorage`, with JSON export/import. No framework, no
TypeScript, no linter/formatter configured.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — production build to `dist/` (gitignored; never edit by hand)
- `npm run preview` — serve the built `dist/`
- `npm test` — run the Vitest suite once
- `npm run test:watch` — run Vitest in watch mode

Dependencies are `vite` and `vitest` (both devDependencies). Do not invent
lint/typecheck commands; none exist.

## Layout and wiring

- `index.html` — static markup with all element IDs (`#task-form`, `#task-input`,
  `#task-list`, `#empty-state`, `#export-btn`, `#import-btn`, `#import-input`,
  `#status`). Entry script is `<script type="module" src="/src/main.js">`.
- `src/main.js` — DOM wiring, rendering, events, status messages, storage-event
  sync, and the `saveTasks()`/`reportLoadIssue()` UI wrappers. Queries DOM
  elements once at top level, so renaming/removing an ID or class in `index.html`
  requires a matching update here.
- `src/tasks.js` — pure task rules: `MAX_TASK_LENGTH` (200), `MAX_IMPORT_BYTES`
  (1 MiB), `MAX_TASKS` (1000), `EXPORT_VERSION` (1), `createTask`,
  `getAddTaskError`, `parseTasks`, `parseImport`, and `buildExportPayload`. No
  DOM or storage access.
- `src/storage.js` — `loadTasks(storage)`, `saveTasks(storage, tasks)`,
  `backupUnreadableData(storage, raw)`, and `parseStoredTasks(raw)`. Storage is
  injected so the module stays testable. `STORAGE_KEY` and `BACKUP_KEY` live
  here.
- `src/style.css` — single stylesheet imported by `main.js`. BEM-ish classes
  (`task__checkbox`, `task--done`) and CSS variables in `:root`. JS event
  delegation matches `.task__checkbox` and `.task__delete` via `closest()`, and
  rows are found via `.task` + `row.dataset.id`; keep those class names stable.
  Interactive control borders use `--control-border`/`--control-border-hover`
  (≥3:1 contrast); lighter `--border` is for decorative borders only. Respects
  `prefers-reduced-motion`.
- `tests/` — Vitest unit tests for `tasks.js` (`tasks.test.js`) and `storage.js`
  (`storage.test.js`). The suite runs in the Node environment with fake storage;
  browser flows are verified with Playwright against the preview, not a
  committed E2E suite.
- `public/robots.txt` — copied to the build root; keep it valid plain text.
- `public/404.html` — static 404 body, used by preview and static hosts.
- `vite.config.js` — preview-only hardening plugin: real 404s for unknown
  paths/assets, CSP/security headers, immutable caching for `/assets/*`, and
  no-cache HTML. Production hosting must mirror these rules; `vite preview` is
  not a production server.
- `.agents/skills/` + `skills-lock.json` — installed agent skills (tooling, not
  app code). `dist/`, `node_modules/` — generated.

## Data and storage conventions

- Persistence key: `project-checklist:v1`, value is a JSON array of
  `{ id, text, done }`. Bump/version the key or migrate in `loadTasks` if the
  task shape changes.
- Backup key: `project-checklist:v1:backup`. When stored data is unreadable,
  `reportLoadIssue()` copies the raw value there before showing a persistent
  error, so later saves do not destroy the only copy.
- `parseTasks(data)` is the single validator/normalizer for both storage and
  import: accepts `{ tasks: [...] }` or a plain array, trims, caps text at
  `MAX_TASK_LENGTH` (200), coerces `done` to boolean (`true` only), regenerates
  IDs, and returns `null` on invalid data. If an object has its own `version`
  property, it must equal `EXPORT_VERSION` (1); plain arrays stay accepted.
  `parseImport(data)` adds error classification (`unsupported-version` vs
  `invalid`) without duplicating validation.
- Export payload: `{ version: 1, exportedAt, tasks: [{ text, done }] }`, built by
  `buildExportPayload`.
- Import: files over `MAX_IMPORT_BYTES` (1 MiB) are rejected before reading.
  Valid imports replace all tasks after `window.confirm`, then save and
  re-render. If the storage write fails, the tasks stay in memory, but the UI
  must show a persistent error rather than the success message.
- `loadTasks(storage)` returns `{ tasks, issue, raw }` where `issue` is `null`,
  `"unreadable"`, or `"unavailable"`. `saveTasks()` in `main.js` returns a
  boolean and surfaces write failures via `showStatus(..., "error")`.
- A `storage` event keeps other tabs in sync: valid new data or a cleared key
  replaces and re-renders tasks; unreadable external data shows an error and
  keeps the current list.
- Mutations follow: update `tasks` array immutably → `saveTasks()` → update DOM
  (`append`/`remove`/`renderTasks`) → `updateEmptyState()`. Storage failures are
  surfaced via `showStatus(..., "error")`; non-error statuses auto-clear after
  `STATUS_TIMEOUT_MS`. Successful add/delete actions show a concise success
  status, but a storage failure must never be overwritten by it.
- Added tasks must respect `MAX_TASKS` before mutating state; `getAddTaskError`
  classifies empty input (`"empty"`) and the cap (`"limit"`). Empty submissions
  show `EMPTY_TASK_MESSAGE` and mark the input `aria-invalid`; editing clears it.
- The add form no longer uses `autofocus`; initial focus stays on the document,
  and first Tab reaches `#task-input`.

## DOM and accessibility conventions

- Build elements with `document.createElement` and set text via `textContent`
  (task text is user input; do not use `innerHTML`).
- `renderTasks` replaces the whole list; add/delete patch the DOM incrementally
  instead. Keep delete focus management (focus next/previous checkbox or the
  input) intact when editing `handleDelete`.
- Keep the contrast tokens in `src/style.css`: placeholder uses `--placeholder`
  (same value as `--muted`) and Delete is never dimmed with opacity. Buttons,
  Delete, and task labels have at least 44 px targets (48 px on coarse pointers).

## Working rules

- Run npm test before saying a change is done.
- Do not add a new npm dependency without asking me first.
