# AGENTS.md

Small vanilla-JS + Vite single-page app ("Project Checklist"): add/check/delete
tasks persisted in `localStorage`, with JSON export/import. No framework, no
TypeScript, no linter/formatter configured.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — production build to `dist/` (gitignored; never edit by hand)
- `npm run preview` — serve the built `dist/`
- `npm test` — run the Vitest unit suite once
- `npm run test:watch` — run Vitest in watch mode
- `npm run test:e2e` — build and run the Chromium Playwright suite against a
  fresh preview on port 4174

Dependencies are `@playwright/test`, `vite`, and `vitest` (all devDependencies).
Install the Playwright browser once per machine with
`npx playwright install chromium` before the first E2E run. Do not add another
npm dependency without asking me first.

## Layout and wiring

- `index.html` — static markup with all element IDs (`#task-form`, `#task-input`,
  `#task-list`, `#empty-state`, `#export-btn`, `#import-btn`, `#import-input`,
  `#status`). `#task-input` has `maxlength` matching `MAX_TASK_LENGTH`; update
  both together. Entry script is `<script type="module" src="/src/main.js">`.
- `src/main.js` — DOM wiring, rendering, events, status messages, storage-event
  sync, and the `saveTasks()`/`reportLoadIssue()` UI wrappers. Queries DOM
  elements once at top level by ID, so renaming/removing an ID in `index.html`
  requires a matching update here. Task-row classes (`.task`, `.task__checkbox`,
  `.task__delete`) are created in JS; keep them stable with `style.css` and
  event delegation.
- `src/tasks.js` — pure task rules: `MAX_TASK_LENGTH`, `MAX_IMPORT_BYTES`,
  `MAX_TASKS`, `EXPORT_VERSION` (values defined here are the source of truth),
  `createTask`, `getAddTaskError`, `parseTasks`, `parseImport`, and
  `buildExportPayload`. No DOM or storage access.
- `src/storage.js` — `loadTasks(storage)`, `saveTasks(storage, tasks)` (imported
  as `writeTasks` in `main.js`), `backupUnreadableData(storage, raw)`, and
  `parseStoredTasks(raw)`. Storage is injected so the module stays testable.
  `STORAGE_KEY` and `BACKUP_KEY` live here. `main.js` also has a local
  `saveTasks()` wrapper that returns a boolean and reports write failures.
- `src/style.css` — single stylesheet imported by `main.js`. BEM-ish classes
  (`task__checkbox`, `task--done`) and CSS variables in `:root`. JS event
  delegation matches `.task__checkbox` and `.task__delete` via `closest()`, and
  rows are found via `.task` + `row.dataset.id`; keep those class names stable.
  The task input and `.btn` controls use `--control-border`/
  `--control-border-hover` (≥3:1 contrast); `.btn--primary` overrides with the
  accent border. Lighter `--border` is for decorative borders only. Respects
  `prefers-reduced-motion`.
- `tests/` — Vitest unit tests for `tasks.js` (`tasks.test.js`) and `storage.js`
  (`storage.test.js`). The suite runs in the Node environment with fake storage.
  Vitest is scoped to `tests/**/*.test.js` in `vite.config.js` so the Playwright
  specs in `e2e/` are not collected by `npm test`.
- `e2e/` — Playwright browser tests for keyboard flows, validation,
  persistence/tab sync, import/export, and preview hardening. They run against a
  freshly built preview via `npm run test:e2e`.
- `playwright.config.js` — Chromium only, `testDir: "e2e"`, and a webServer that
  builds and serves `vite preview` on `127.0.0.1:4174` with
  `reuseExistingServer: false` and `--strictPort --bypass-lock` (the Vite 8
  command lock would otherwise reject a second preview while a manual one is
  running; the dedicated port prevents conflicts).
- `public/robots.txt` — copied to the build root; keep it valid plain text.
- `public/404.html` — static 404 body, used by preview and static hosts.
- `vite.config.js` — preview-only hardening plugin (`configurePreviewServer`
  only): real 404s for unknown paths/assets, CSP/security headers, immutable
  caching for `/assets/*`, and no-cache HTML. The CSP allows same-origin scripts
  and styles only: no inline scripts, inline styles/`style=` attributes, inline
  handlers, or external CDNs; `data:` URLs are allowed only for images (the
  favicon). `npm run dev` does not apply the plugin or CSP, so changes can work
  in dev and fail under preview/production. Production hosting must mirror these
  rules; `vite preview` is not a production server. The build and preview
  middleware assume root hosting (`/`); a subpath deploy (for example a GitHub
  Pages project site) needs a matching `base` plus middleware/test updates. Keep
  the `CONTENT_SECURITY_POLICY` constant in `vite.config.js` as the source of
  truth when adding host header configuration.
- `README.md`, `plan.md`, `todo.md` — user-facing docs, current plan/status, and
  prioritized backlog (unique task IDs and urgency scores). Keep them and this
  file in sync when behavior, constants, storage keys, commands, or scope
  change.
- `.agents/skills/` + `skills-lock.json` — installed agent skills (tooling, not
  app code). `dist/`, `node_modules/` — generated.

## Data and storage conventions

- Persistence key: `project-checklist:v1`, value is a JSON array of
  `{ id, text, done }`. Bump/version the key or migrate in `loadTasks` if the
  task shape changes.
- Backup key: `project-checklist:v1:backup`. When stored data is unreadable,
  `reportLoadIssue()` calls `backupUnreadableData` before showing a persistent
  error, so later saves do not destroy the only copy. The backup is written only
  when none exists; an existing backup is preserved even if it differs (first
  backup wins), and the function returns whether the current raw value is
  backed up.
- `parseTasks(data)` is the single validator/normalizer for both storage and
  import: accepts `{ tasks: [...] }` or a plain array, trims, caps text at
  `MAX_TASK_LENGTH`, coerces `done` to boolean (`true` only), regenerates IDs,
  and returns `null` on invalid data. It rejects lists over `MAX_TASKS` and
  rejects the whole input if any task text is blank after trimming. If an
  object has its own `version` property, it must equal `EXPORT_VERSION`; plain
  arrays stay accepted. `parseImport(data)` adds error classification without
  duplicating validation and returns `"unsupported-version"`,
  `"too-many-tasks"`, or `"invalid"` on failure.
- Export payload: `{ version: EXPORT_VERSION, exportedAt, tasks: [{ text, done }] }`,
  built by `buildExportPayload`.
- Import: files over `MAX_IMPORT_BYTES` are rejected before reading. Valid
  imports replace all tasks after `window.confirm`, then save and re-render. If
  the storage write fails, the tasks stay in memory, but the UI must show a
  persistent error rather than the success message.
- `loadTasks(storage)` returns `{ tasks, issue, raw }` where `issue` is `null`,
  `"unreadable"`, or `"unavailable"`. `saveTasks(storage, tasks)` in
  `src/storage.js` returns a boolean; the local `saveTasks()` wrapper in
  `main.js` surfaces write failures via `showStatus(..., "error")`.
- A `storage` event keeps other tabs in sync: valid new data or a cleared key
  replaces and re-renders tasks; unreadable external data shows an error and
  keeps the current list.
- Mutations follow: update `tasks` array immutably → `saveTasks()` → update DOM
  (`append`/`remove`/`renderTasks`) → `updateEmptyState()`. Call `clearStatus()`
  before mutations that replace or remove state (for example toggle, delete,
  import) so stale auto-clear timers don't erase a later message. Storage
  failures are surfaced via `showStatus(..., "error")`; non-error statuses
  auto-clear after `STATUS_TIMEOUT_MS`, while errors persist until cleared.
  Successful add/delete actions show a concise success status, but a storage
  failure must never be overwritten by it.
- Added tasks must respect `MAX_TASKS` before mutating state; `getAddTaskError`
  checks blank input (`"empty"`) before the cap (`"limit"`). Empty submissions
  show `EMPTY_TASK_MESSAGE` and mark the input `aria-invalid`; editing clears it.
- Do not add `autofocus`; initial focus stays on the document, and first Tab
  reaches `#task-input`.

## DOM and accessibility conventions

- Build elements with `document.createElement` and set text via `textContent`
  (task text is user input; do not use `innerHTML`).
- `renderTasks` replaces the whole list; add/delete patch the DOM incrementally
  instead. Keep delete focus management (focus next/previous checkbox or the
  input) intact when editing `handleDelete`.
- `#status` is the single polite live region (`role="status" aria-live="polite"`).
  `showStatus(message, tone)` supports `info`, `success`, and `error`; errors
  persist until cleared, non-error statuses auto-clear after
  `STATUS_TIMEOUT_MS`, and `clearStatus()` cancels stale timers and removes the
  tone. A success status must never overwrite a storage error.
- The task input has an `.sr-only` label ("New task"); the Delete button gets an
  `aria-label` that includes the task text (`Delete "<task>"`). Keep accessible
  names in sync with behavior.
- Keep the contrast tokens in `src/style.css`: placeholder uses `--placeholder`
  (same value as `--muted`) and Delete is never dimmed with opacity. Buttons,
  Delete, and task labels have at least 44 px targets (48 px on coarse pointers).

## Working rules

- Run `npm test` before saying a change is done.
- For changes affecting built output or browser behavior, also run
  `npm run test:e2e` (install Chromium once with `npx playwright install chromium`).
- Do not add a new npm dependency without asking me first.
- Keep `AGENTS.md`, `README.md`, `plan.md`, and `todo.md` in sync when behavior,
  constants, storage keys, commands, or scope change.
