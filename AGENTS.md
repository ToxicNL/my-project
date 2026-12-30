# AGENTS.md

Small vanilla-JS + Vite single-page app ("Project Checklist"): add/check/delete/edit
tasks with filters, a remaining count, and clear-completed persisted in
`localStorage`, with JSON export/import. No framework, no TypeScript, no
linter/formatter configured.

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

Build and preview honor `BASE_PATH` for subpath hosting (default `/`; for
example `BASE_PATH=/project-checklist/ npm run build`). Playwright derives its
base URL from the same variable.

## Layout and wiring

- `index.html` — static markup with all element IDs (`#task-form`, `#task-input`,
  `#task-list`, `#empty-state`, `#remaining-count`, `#task-filters`,
  `#export-btn`, `#import-btn`, `#clear-completed-btn`, `#import-input`,
  `#status`). `#task-input` has `maxlength` matching `MAX_TASK_LENGTH`; update
  both together. The head includes static private-indexing/referrer meta
  (`robots: noindex`, `referrer: strict-origin-when-cross-origin`) and gets a
  build-injected CSP meta; there is intentionally no canonical link. Filter
  controls are native buttons with `data-filter="all|active|done"` and
  `aria-pressed` inside a labelled group. Entry script is
  `<script type="module" src="/src/main.js"></script>`.
- `src/main.js` — DOM wiring, rendering, editing, filters, counts, events, status
  messages, storage-event sync, and the `saveTasks()`/`reportLoadIssue()` UI
  wrappers. Queries DOM elements once at top level by ID, so renaming/removing
  an ID in `index.html` requires a matching update here. Task-row and editor
  classes (`.task`, `.task__checkbox`, `.task__delete`, `.task__edit`,
  `.task__actions`, `.task__editor`, `.task__editor-input`, `.task__save`,
  `.task__cancel`, `.task--editing`) are created in JS; keep them stable with
  `style.css` and event delegation. State includes `editingId` and a derived
  `activeFilter` (default `"all"`, not persisted; resets on reload). Event
  delegation handles row clicks, editor submit/input/keydown, and toggle/delete
  changes. `renderTasks()` renders `filterTasks(tasks, activeFilter)` while
  keeping the full `tasks` array in memory/storage; `updateEmptyState()` sets
  filter-aware empty text and updates the remaining count and Clear completed
  button.
- `src/tasks.js` — pure task rules: `MAX_TASK_LENGTH`, `MAX_IMPORT_BYTES`,
  `MAX_TASKS`, `EXPORT_VERSION` (values defined here are the source of truth),
  `createTask`, `getAddTaskError`, `updateTaskText`, `filterTasks`,
  `countRemaining`, `removeCompleted`, `parseTasks`, `parseImport`, and
  `buildExportPayload`. No DOM or storage access. Helpers are immutable:
  `updateTaskText` preserves `id`/`done` and rejects blank text/unknown ids;
  `filterTasks` handles `all`/`active`/`done`; `countRemaining` counts all
  incomplete tasks; `removeCompleted` keeps incomplete tasks.
- `src/storage.js` — `loadTasks(storage)`, `saveTasks(storage, tasks)` (imported
  as `writeTasks` in `main.js`), `backupUnreadableData(storage, raw)`, and
  `parseStoredTasks(raw)`. Storage is injected so the module stays testable.
  `STORAGE_KEY` and `BACKUP_KEY` live here. `main.js` also has a local
  `saveTasks()` wrapper that returns a boolean and reports write failures.
- `src/style.css` — single stylesheet imported by `main.js`. BEM-ish classes
  (`task__checkbox`, `task--done`, `task__edit`, `task__editor`,
  `task__editor-input`, `task__actions`, `task--editing`, `task-filters`,
  `task-filters__btn`, `task-summary`) and CSS variables in `:root`. JS event
  delegation matches `.task__checkbox`, `.task__delete`, `.task__edit`, and
  `.task__cancel` via `closest()`, and rows are found via `.task` +
  `row.dataset.id`; keep those class names stable. The task input, `.btn`
  controls, filter buttons, and inline editor use `--control-border`/
  `--control-border-hover` (≥3:1 contrast); `.btn--primary` and selected filters
  use accent styling. Lighter `--border` is decorative only. `.task__editor-input`
  uses danger styles for `[aria-invalid="true"]`; `.btn:disabled` stays readable
  without opacity dimming. Below 440px, `.task__actions` stack below the
  full-width task text. Respects `prefers-reduced-motion`.
- `tests/` — Vitest unit tests for `tasks.js` (`tasks.test.js`), `storage.js`
  (`storage.test.js`), and `preview-hardening.js` (`preview-hardening.test.js`).
  They run in the Node environment (storage tests use fake storage). Vitest is
  scoped to `tests/**/*.test.js` in `vite.config.js` so the Playwright specs in
  `e2e/` are not collected by `npm test`. The suite currently has 75 tests.
- `e2e/` — 11 Playwright specs (39 tests) for keyboard flows, editing, counts,
  clearing, filters, persistence/tab sync, import/export, preview hardening,
  styles/contrast/motion, responsive UX, and built deployment files. They run
  against a freshly built preview via `npm run test:e2e` at the default root and
  with `BASE_PATH` set.
- `playwright.config.js` — Chromium only, `testDir: "e2e"`, and a webServer that
  builds and serves `vite preview` on `127.0.0.1:4174` with
  `reuseExistingServer: false` and `--strictPort --bypass-lock` (the Vite 8
  command lock would otherwise reject a second preview while a manual one is
  running; the dedicated port prevents conflicts). `baseURL` and `webServer.url`
  come from `normalizeBasePath(process.env.BASE_PATH)`.
- `public/robots.txt` — copied to the build root; private indexing
  (`User-agent: *` / `Disallow: /`) with no Sitemap line.
- `public/404.html` — static 404 body, used by preview and static hosts; its
  home link uses the `__BASE_PATH__` placeholder, replaced at build/preview.
- `vite.config.js` — Vite config: `base` from
  `normalizeBasePath(process.env.BASE_PATH)`, the preview hardening plugin, and
  `test.include: ["tests/**/*.test.js"]`.
- `preview-hardening.js` — shared base/CSP/preview helpers and
  `previewHardeningPlugin()`. Build injects the CSP meta into `index.html` and
  rewrites the `404.html` base placeholder; preview handles base redirects/
  stripping, real 404s for unknown paths/assets, security headers, immutable
  caching for `/assets/*`, and no-cache HTML. The CSP allows same-origin scripts
  and styles only: no inline scripts, inline styles/`style=` attributes, inline
  handlers, or external CDNs; `data:` URLs are allowed only for images (the
  favicon). `CONTENT_SECURITY_POLICY`/`CONTENT_SECURITY_POLICY_META` here are the
  source of truth. `npm run dev` does not apply preview headers or the CSP, so
  changes can work in dev and fail under preview/production. `vite preview` is
  not a production server. GitHub Pages sends HSTS automatically
  (`Strict-Transport-Security: max-age=31556952`), but deployment receives only
  the meta CSP and referrer policy, not the preview CSP header, `nosniff`,
  `X-Frame-Options`, or custom immutable caching (`Cache-Control: max-age=600`);
  full header parity needs a fronting proxy/CDN.
- `.github/workflows/deploy.yml` — GitHub Pages workflow: pushes to `main` plus
  `workflow_dispatch`; uses `actions/configure-pages` base path as `BASE_PATH`,
  builds with `npm ci`, and deploys `dist` via the Pages actions. No SPA
  catch-all rewrite, and no host config files (`_headers`/`_redirects`). Pages
  source is GitHub Actions; the live site is
  <https://toxicnl.github.io/my-project/> (default project URL, no custom
  domain, verified 2026-12-30 with 48/48 live browser checks). Successful runs:
  `52694497112` (manual) and `52694917320` (push). Only manual screen-reader and
  real-device checks remain pending (see `todo.md`).
- `changelog.md` — optimization baseline and OPT-02..05 measurements/results;
  update it when performance work or measured results change.
- `README.md`, `plan.md`, `todo.md` — user-facing docs, current plan/status, and
  backlog/manual-check status (unique task IDs and historical urgency scores).
  Keep them, `changelog.md`, and this file in sync when behavior, constants,
  storage keys, commands, scope, or performance results change.
- `.agents/skills/` + `skills-lock.json`, `.opencode/agents/reviewer.md` —
  installed agent skills and review subagent config (tooling, not app code).
  Generated/ignored folders: `dist/`, `node_modules/`, `test-results/`,
  `playwright-report/`, `blob-report/`; do not edit generated output by hand.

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
  persistent error rather than the success message. Importing resets
  `editingId`; the active filter still determines which imported rows are
  visible.
- `loadTasks(storage)` returns `{ tasks, issue, raw }` where `issue` is `null`,
  `"unreadable"`, or `"unavailable"`. `saveTasks(storage, tasks)` in
  `src/storage.js` returns a boolean; the local `saveTasks()` wrapper in
  `main.js` surfaces write failures via `showStatus(..., "error")`.
- A `storage` event keeps other tabs in sync: valid new data or a cleared key
  replaces and re-renders tasks; unreadable external data shows an error and
  keeps the current list. Both external branches reset `editingId`; the active
  filter still controls the rendered subset.
- Mutations follow: update `tasks` array immutably → `saveTasks()` → update DOM
  (`append`/`remove`/`renderTasks`) → `updateEmptyState()`. Call `clearStatus()`
  before mutations that replace or remove state (for example toggle, delete,
  import, clear) so stale auto-clear timers don't erase a later message. Storage
  failures are surfaced via `showStatus(..., "error")`; non-error statuses
  auto-clear after `STATUS_TIMEOUT_MS`, while errors persist until cleared.
  Successful actions show concise success statuses (`Task added.`,
  `Task updated.`, `Task deleted.`, `Cleared N completed task(s).`), but a
  storage failure must never be overwritten by one.
- Added tasks must respect `MAX_TASKS` before mutating state; `getAddTaskError`
  checks blank input (`"empty"`) before the cap (`"limit"`). Empty submissions
  show `EMPTY_TASK_MESSAGE` and mark the input `aria-invalid`; editing clears it.
- Edit in place: `updateTaskText(tasks, id, rawText)` returns a new array or
  `null` for blank/unknown input. Blank edit submissions show
  `EMPTY_EDIT_MESSAGE`, set `aria-invalid`, and keep the editor open; typing
  clears the error state. Enter saves, Escape cancels, Save/Cancel restore focus
  to the row's Edit button. An editing row omits its checkbox, Delete, and Edit
  controls. Only show `"Task updated."` when `saveTasks()` succeeds; storage
  errors win. `editingId` is reset on filter changes, import, storage sync, and
  clear.
- Filters/count/clear: `activeFilter` is derived UI state (`"all"` default, not
  persisted), and `renderTasks()` shows `filterTasks(tasks, activeFilter)` while
  `tasks` and storage remain complete. Empty-state text is: no tasks → `No tasks
  yet. Add your first one above.`; empty Active view → `No active tasks.
  Everything is done.`; empty Done view → `No completed tasks yet.`; fallback
  `No tasks match this filter.`. Adding under the Done filter still saves the
  active task but does not append a hidden row. Toggling a row so it leaves the
  current filter removes it and, if it contained focus, moves focus to the next
  or previous visible checkbox, else the input. `countRemaining(tasks)` counts
  all incomplete tasks regardless of filter. Clear completed is disabled when
  there are no completed tasks, has a count-aware label, confirms with the
  count (`Clear N completed task(s)? This can't be undone.`), removes completed
  tasks with `removeCompleted`, announces `Cleared N completed task(s).`,
  focuses the input, and never overwrites a storage failure. If a focused
  Clear completed button becomes disabled, focus moves to the input.
- Do not add `autofocus`; initial focus stays on the document, and first Tab
  reaches `#task-input`.

## DOM and accessibility conventions

- Build elements with `document.createElement` and set text via `textContent`
  (task text is user input; do not use `innerHTML`).
- `renderTasks` replaces the whole list; add/delete patch the DOM incrementally
  instead. Keep delete focus management (focus next/previous checkbox or the
  input) intact when editing `handleDelete`; keep toggle focus movement and
  Clear completed focus fallback intact.
- `#status` is the single polite live region (`role="status" aria-live="polite"`).
  `showStatus(message, tone)` supports `info`, `success`, and `error`; errors
  persist until cleared, non-error statuses auto-clear after
  `STATUS_TIMEOUT_MS`, and `clearStatus()` cancels stale timers and removes the
  tone. A success status must never overwrite a storage error.
- `#remaining-count` is plain visible text (not a live region). Filter controls
  use native buttons inside `role="group" aria-label="Filter tasks"` with
  `aria-pressed` reflecting `activeFilter`.
- The task input has an `.sr-only` label ("New task"). Edit uses labels `Edit
  task: <text>`, `Save "<text>"`, and `Cancel editing "<text>"`; the Delete
  button gets an `aria-label` that includes the task text (`Delete "<task>"`).
  Keep accessible names in sync with behavior.
- Keep the contrast tokens in `src/style.css`: placeholder uses `--placeholder`
  (same value as `--muted`), Delete is never dimmed with opacity, and disabled
  controls stay readable without opacity dimming. Buttons, filter controls,
  Delete, Edit, task labels, and editor controls have at least 44 px targets
  (48 px on coarse pointers); keep focus-visible outlines.

## Working rules

- Run `npm test` before saying a change is done.
- For changes affecting built output or browser behavior, also run
  `npm run test:e2e` (install Chromium once with `npx playwright install chromium`).
  For base-path/preview/404 changes, rerun it with `BASE_PATH` set (for example
  `/project-checklist/`) as well as at the default root.
- Do not add a new npm dependency without asking me first.
- Keep `AGENTS.md`, `README.md`, `plan.md`, `todo.md`, and `changelog.md` in
  sync when behavior, constants, storage keys, commands, scope, or measured
  performance results change.
