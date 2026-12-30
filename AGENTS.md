# AGENTS.md

Small vanilla-JS + Vite single-page app ("Project Checklist"): add/check/delete/edit
tasks with search, filters, a remaining count, progress, one-level undo, and
clear-completed persisted in `localStorage`, with JSON export/import. No
framework, no TypeScript, no linter/formatter configured.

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
  `#task-search` in `.task-search` with `#clear-search-btn`, `#task-filters`,
  `#task-progress`/`#task-progress-bar`/`#task-progress-label`, `#task-list`,
  `#empty-state`, `#remaining-count`, `#export-btn`, `#import-btn`,
  `#clear-completed-btn`, `#import-input`, `.status-row` containing `#status`
  and `#undo-btn`). `#task-input` has `maxlength` matching `MAX_TASK_LENGTH`;
  update both together. The head includes static private-indexing/referrer meta
  (`robots: noindex`, `referrer: strict-origin-when-cross-origin`) and gets a
  build-injected CSP meta; there is intentionally no canonical link. Search is a
  labelled native `type="search"` input with a hidden-when-empty Clear button.
  Filter controls are native buttons with `data-filter="all|active|done"` and
  `aria-pressed` inside a labelled group. Progress uses a native `<progress>`
  with `max`/`value` set via DOM props (no inline styles) plus a visible
  `aria-hidden` label; `#undo-btn` is a hidden-when-inactive button outside the
  live region. Entry script is `<script type="module" src="/src/main.js"></script>`.
- `src/main.js` — DOM wiring, rendering, editing, search, filters, counts,
  progress, undo, events, status messages, storage-event sync, and the
  `saveTasks()`/`reportLoadIssue()` UI wrappers. Queries DOM elements once at top
  level by ID, so renaming/removing an ID in `index.html` requires a matching
  update here. Task-row and editor classes (`.task`, `.task__checkbox`,
  `.task__delete`, `.task__edit`, `.task__actions`, `.task__editor`,
  `.task__editor-input`, `.task__save`, `.task__cancel`, `.task--editing`) are
  created in JS; keep them stable with `style.css` and event delegation. State
  includes `editingId`, derived `activeFilter` (default `"all"`) and
  `searchQuery` (default `""`; neither is persisted; both reset on reload), plus
  in-memory one-level `pendingUndo`/`undoTimer`. Event delegation handles row
  clicks, editor submit/input/keydown, and toggle/delete changes; search handles
  input, Escape, Clear, and the document-level `/` shortcut. `renderTasks()`
  renders `filterTasks(tasks, activeFilter, searchQuery)` while keeping the full
  `tasks` array in memory/storage; `updateEmptyState()` uses the rendered row
  count and one `getTaskStats(tasks)` pass to set empty text and update the
  remaining count, Clear completed button, and progress. `UNDO_TIMEOUT_MS` is
  8000 ms; `showUndoStatus()`/`clearPendingUndo()`/`handleUndo()` manage one-level
  restore snapshots and their button/status labels.
- `src/tasks.js` — pure task rules: `MAX_TASK_LENGTH`, `MAX_IMPORT_BYTES`,
  `MAX_TASKS`, `EXPORT_VERSION` (values defined here are the source of truth),
  `createTask`, `getAddTaskError`, `updateTaskText`, `filterTasks`, `matchesTask`,
  `getTaskStats`, `setTaskDone`, `countRemaining`, `removeCompleted`, `parseTasks`,
  `parseImport`, and `buildExportPayload`. No DOM or storage access. Helpers are
  immutable: `updateTaskText` preserves `id`/`done` and rejects blank text/unknown
  ids; `setTaskDone(tasks, id, done)` returns a new array or `null` for
  invalid/unknown input; `matchesTask(task, filter, query)` checks filter and
  trimmed, case-insensitive literal substring search; `filterTasks(tasks, filter,
  query)` handles `all`/`active`/`done` plus optional search; `getTaskStats`
  returns `{ total, completed, remaining }` in one pass; `countRemaining` counts
  all incomplete tasks (delegating to `getTaskStats`); `removeCompleted` keeps
  incomplete tasks.
- `src/storage.js` — `loadTasks(storage)`, `saveTasks(storage, tasks)` (imported
  as `writeTasks` in `main.js`), `backupUnreadableData(storage, raw)`, and
  `parseStoredTasks(raw)`. Storage is injected so the module stays testable.
  `STORAGE_KEY` and `BACKUP_KEY` live here. `main.js` also has a local
  `saveTasks()` wrapper that returns a boolean and reports write failures.
- `src/style.css` — single stylesheet imported by `main.js`. BEM-ish classes
  (`task__checkbox`, `task--done`, `task__edit`, `task__editor`,
  `task__editor-input`, `task__actions`, `task--editing`, `task-filters`,
  `task-filters__btn`, `task-summary`, `task-search`, `task-progress`,
  `status-row`) and CSS variables in `:root`. JS event delegation matches
  `.task__checkbox`, `.task__delete`, `.task__edit`, and `.task__cancel` via
  `closest()`, and rows are found via `.task` + `row.dataset.id`; keep those
  class names stable. The task input, `.task-search__input`, `.btn` controls,
  filter buttons, and inline editor use `--control-border`/
  `--control-border-hover` (≥3:1 contrast); `.btn--primary` and selected filters
  use accent styling. Lighter `--border` is decorative only. `.task__editor-input`
  uses danger styles for `[aria-invalid="true"]`; `.btn:disabled` stays readable
  without opacity dimming. `.task-search__clear`, `.status-row__undo`, and
  `.task-progress` have explicit `[hidden]` display rules (class display can
  override the UA hidden rule). Progress track/fill use `--accent-soft`/
  `--accent`; below 440px the merged media block stacks the form, filters,
  editor controls, and `.task__actions` below the full-width task text.
  Respects `prefers-reduced-motion`.
- `tests/` — Vitest unit tests for `tasks.js` (`tasks.test.js`), `storage.js`
  (`storage.test.js`), and `preview-hardening.js` (`preview-hardening.test.js`).
  They run in the Node environment (storage tests use fake storage). Vitest is
  scoped to `tests/**/*.test.js` in `vite.config.js` so the Playwright specs in
  `e2e/` are not collected by `npm test`. The suite currently has 85 tests.
- `e2e/` — 12 Playwright specs (49 tests) for keyboard flows, editing, counts,
  clearing, filters, search/progress/undo, persistence/tab sync, import/export,
  preview hardening, styles/contrast/motion, responsive UX, and built deployment
  files. They run against a freshly built preview via `npm run test:e2e` at the
  default root and with `BASE_PATH` set.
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
- `changelog.md` — optimization baseline and OPT-02..06 measurements/results;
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
  `editingId`; the active filter/search still determine which imported rows are
  visible. A successful import offers one-level undo of the previous list.
- `loadTasks(storage)` returns `{ tasks, issue, raw }` where `issue` is `null`,
  `"unreadable"`, or `"unavailable"`. `saveTasks(storage, tasks)` in
  `src/storage.js` returns a boolean; the local `saveTasks()` wrapper in
  `main.js` surfaces write failures via `showStatus(..., "error")`.
- A `storage` event keeps other tabs in sync: valid new data or a cleared key
  replaces and re-renders tasks; unreadable external data shows an error and
  keeps the current list. Both external branches reset `editingId` and clear any
  pending undo; the active filter/search still control the rendered subset.
- Mutations follow: update `tasks` array immutably → `saveTasks()` → update DOM
  (`append`/`remove`/`renderTasks`) → `updateEmptyState()`. Call `clearStatus()`
  before mutations that replace or remove state (for example toggle, delete,
  import, clear) so stale auto-clear timers don't erase a later message. Storage
  failures are surfaced via `showStatus(..., "error")`; non-error statuses
  auto-clear after `STATUS_TIMEOUT_MS`, while errors persist until cleared.
  Successful actions show concise success statuses (`Task added.`,
  `Task updated.`, `Task deleted. Undo available.`, `Cleared N completed
  task(s). Undo available.`, `Imported N task(s). Undo available.`), but a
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
  errors win. If an edit no longer matches the current filter/search, remove its
  row and move focus to the next/previous visible Edit button or `#task-input`.
  `editingId` is reset on filter/search changes, import, storage sync, undo,
  clear, and opening another editor.
- Filters/search/progress: `activeFilter` (`"all"` default) and `searchQuery`
  (`""` default) are derived UI state, not persisted, and reset on reload.
  `renderTasks()` shows `filterTasks(tasks, activeFilter, searchQuery)` while
  `tasks` and storage remain complete. Search matches task text case-insensitively
  after trimming; combine it with filters. Typing re-renders immediately (no
  debounce unless 1,000-task measurements show a need). Escape clears a non-empty
  query; Clear clears, re-renders, and refocuses the search input; `/` focuses
  search when focus is not in an input/textarea/select/contenteditable and no
  modifier is held. Empty-state text priority is: no tasks → `No tasks yet. Add
  your first one above.`; no visible rows with a non-empty query → `No tasks
  match your search.`; empty Active → `No active tasks. Everything is done.`;
  empty Done → `No completed tasks yet.`; fallback `No tasks match this filter.`.
  Adding under a filter/search still saves the task but only appends a row when
  `matchesTask` is true. Toggling a row so it leaves the view removes it and
  moves focus to the next/previous visible checkbox or the input when it held
  focus. `getTaskStats(tasks)` supplies full-list counts; `countRemaining(tasks)`
  counts all incomplete tasks regardless of filter/search. Progress (`#task-progress`)
  is hidden when there are no tasks, otherwise shows native `<progress>` value/
  max and label `${completed} of ${total} done` using full-list counts; it is not
  a live region. If a focused Clear completed button becomes disabled, focus
  moves to the input.
- Clear completed: disabled when nothing is completed, count-aware label, confirm
  copy `Clear N completed task(s)?` (no "can't be undone" because undo is
  offered), removes completed tasks with `removeCompleted`, announces `Cleared N
  completed task(s). Undo available.`, focuses the input, and never overwrites a
  storage failure.
- Undo: one-level in-memory snapshot (`pendingUndo`) for delete, clear completed,
  and import replace, offered only when `saveTasks()` succeeds. Delete has no
  confirm; clear/import keep confirms. `showUndoStatus()` sets `#undo-btn`
  visible with contextual aria-label (`Undo delete`, `Undo clear completed`,
  `Undo import`), shows the success status with `Undo available.`, and clears
  both status and button after `UNDO_TIMEOUT_MS` (8000 ms). Restore messages:
  `Task restored.` (delete), `Restored N completed task(s).` (clear), `Previous
  list restored.` (import). Undo restores the snapshot, resets `editingId`,
  saves, re-renders, focuses `#task-input`, and shows success only if save
  succeeds (storage failure keeps a persistent error and no undo). Any other
  status/mutation (add, toggle, edit save, another delete/clear/import, import
  cancel/error), storage sync, storage failure, reload, or tag close clears a
  pending undo; filter/search changes keep it. Undo is not persisted.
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
  tone. `showUndoStatus()`/`clearPendingUndo()` manage the 8 s undo timer
  separately; `#undo-btn` sits beside `#status` in `.status-row` outside the live
  region. A success status must never overwrite a storage error.
- `#remaining-count` and `#task-progress-label` are plain visible text (not live
  regions). Progress is a native `<progress aria-label="Completed tasks">` with
  DOM `value`/`max` (no inline styles). Filter controls use native buttons inside
  `role="group" aria-label="Filter tasks"` with `aria-pressed` reflecting
  `activeFilter`. Search is a labelled `type="search"` input; `#clear-search-btn`
  is hidden when empty and has `aria-label="Clear search"`; `#undo-btn` has a
  contextual aria-label and returns to `Undo` when cleared.
- The task input has an `.sr-only` label ("New task"). Edit uses labels `Edit
  task: <text>`, `Save "<text>"`, and `Cancel editing "<text>"`; the Delete
  button gets an `aria-label` that includes the task text (`Delete "<task>"`).
  Keep accessible names in sync with behavior.
- Keep the contrast tokens in `src/style.css`: placeholder uses `--placeholder`
  (same value as `--muted`), Delete is never dimmed with opacity, and disabled
  controls stay readable without opacity dimming. Buttons, filter controls,
  Delete, Edit, task labels, editor controls, the task/search inputs, visible
  Clear search, and visible Undo have at least 44 px targets (48 px on coarse
  pointers); keep focus-visible outlines.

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
