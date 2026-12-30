# One-Page Project Checklist (Vite) — Plan

## Current status

- **Live site:** <https://toxicnl.github.io/my-project/> (default GitHub Pages
  project URL; no custom domain configured; Pages source is **GitHub Actions**).
- **Implementation:** all planned in-app features (including search, progress,
  and one-level undo), UI/accessibility work, and optimization are complete. No
  additional in-app features are scheduled.
- **Verification:** `npm test` passes 91/91 unit tests (3 files);
  `npm run test:bench` runs 3 benchmark groups (verbose reporter prints tables);
  `npm run test:e2e` passes 66/66 Playwright Chromium tests (13 specs) at the
  default root and with `BASE_PATH=/project-checklist/`; `npm run build`
  succeeds and final root/subpath builds stay within the OPT-08 asset budgets.
  The live site remains the earlier verified build (HTTP checks and 48/48 live
  browser checks on 2026-12-30) until the next push to `main`; the latest local
  changes (OPT-08 Phases 0–4 complete + OPT-09 UI/a11y/perf pass) are verified
  by the test suite.
- **Pending:** manual screen-reader and real-device checks (see `todo.md`).
- **Related docs:** [README.md](README.md) covers usage and commands;
  [changelog.md](changelog.md) records the optimization baseline and OPT-02..09
  results plus the OPT-08 baseline and Phase 1–4 results; [todo.md](todo.md)
  tracks remaining manual checks.

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add Task**). The form
  is `novalidate`; blank submissions and tasks beyond the 1,000-task limit are
  rejected with an inline, announced error in `#task-error` linked via
  `aria-describedby` (the limit uses `1,000` formatting).
- Edit task text in place with the per-row **Edit** button and inline Save/Cancel
  editor. Enter saves, Escape cancels (ignoring IME composition), and blank edits
  show an inline, announced error and `aria-invalid` while staying in edit mode.
- Check a task off, or delete it. Add, edit, delete, clear, import, and undo
  results are announced through the global status live region; field validation
  errors use their own inline live regions.
- Search tasks as you type with a labelled search field: case-insensitive,
  trimmed substring matching combined with filters. Escape clears a non-empty
  query, and a Clear button appears while the query is non-empty. There is no
  `/` shortcut (WCAG 2.1.4). Search only changes visible rows; the full list
  stays in memory and storage.
- Filter tasks with native **All / Active / Done** buttons (`aria-pressed`). The
  selected filter syncs to `?filter=active|done` (preserving base path/other
  params) and restores on reload; search resets on reload. Filtering and
  searching change only the visible rows; each filter has a distinct empty state,
  and a non-matching search shows `No tasks match your search.`.
- Show a visible remaining-task count (`N task(s) left`) and a native progress
  bar with `X of Y done`. Both use full-list counts regardless of active
  filter/search; progress is hidden when there are no tasks.
- Undo a successful delete, clear completed, or import replace within 8 seconds
  using the Undo button beside the status message. The timer pauses while the
  status row is hovered or focused, and focus returns to the input if Undo
  disappears while focused. Only one level is kept in memory and it is not
  persisted; other actions, storage sync, reload, or closing the tab discard it.
  Filter/search changes keep it.
- Clear completed tasks with the Title Case **Clear Completed** button after
  confirmation, preserving active tasks and focusing the input; the button is
  count-aware and disabled when nothing is completed. The confirm copy is
  `Clear N completed task(s)?` (no "can't be undone" because Undo is offered).
- Auto-save tasks and their checked state in the browser (`localStorage`, key
  `project-checklist:v1`), so the list survives closing and reopening the page.
- Keep other open tabs in sync through the browser's `storage` event.
- **Export** the list to a JSON file (`project-checklist-YYYY-MM-DD.json`).
- **Import** a previously exported JSON file, replacing the current list after a
  confirmation prompt. Invalid, unsupported-version, too-many-tasks, or
  oversized (over 1&nbsp;MiB) files are rejected with an error that explains what
  to fix and leave the current list untouched.
- If saved data is ever unreadable, back it up under
  `project-checklist:v1:backup` only when no backup exists (existing backups are
  preserved), and show an error rather than silently discarding it.

### Deliberately out of scope for now

- Accounts, cloud sync, or a backend

## Deployment (GitHub Pages)

- **Live deployment:** <https://toxicnl.github.io/my-project/> is served from
  the default project Pages URL under `/my-project/`; no custom domain is
  configured. Repository **Settings → Pages → Source** is **GitHub Actions**.
- **Workflow:** `.github/workflows/deploy.yml` runs on pushes to `main`, pull
  requests, and manual `workflow_dispatch`. A `verify` job runs `npm test`,
  Playwright Chromium, and `npm run test:e2e` at both root and
  `BASE_PATH=/project-checklist/`; the `deploy` job needs `verify`, skips pull
  requests, configures Pages (`actions/configure-pages` supplies `BASE_PATH`),
  runs `npm ci`, builds `dist/`, uploads it, and deploys via the Pages actions.
  All actions are pinned to full commit SHAs, jobs have 15-minute timeouts, and
  Node 24 is used. Successful runs: `52694497112` (manual, `d4218c0`) and
  `52694917320` (push, `909228f`).
- **Hosting paths:** root hosting (`/`) is the default locally; subpath project
  sites are supported through `BASE_PATH`. No SPA catch-all rewrite and no host
  config files (`_headers`/`_redirects`) are emitted.
- **Private indexing:** `index.html` and `404.html` carry `robots: noindex`;
  `robots.txt` uses `Disallow: /`. On a project subpath, `robots.txt` is not at
  the origin root and crawlers may ignore it; the `noindex` meta remains
  effective. No canonical link, sitemap, or `Sitemap:` line is added because the
  site is intentionally private. `noindex` and `Disallow: /` discourage indexing
  but do not restrict access.
- **Verification (2026-12-30):** `/my-project` 301-redirects to `/my-project/`;
  the page and hashed assets under `/my-project/assets/...` return `200`;
  unknown paths return `404` with the static "Page not found" body and
  `/my-project/` home link. The live head has the build-injected CSP meta
  (same-origin scripts/styles, `data:` images only, no `frame-ancestors`),
  `robots: noindex`, and `referrer: strict-origin-when-cross-origin`, with no
  canonical link; `robots.txt` returns `200` with `Disallow: /` and no `Sitemap`
  line. Live browser checks passed 48/48: initial focus/Tab, add, checkbox/Space
  toggle, inline edit, All/Active/Done filters with empty state, remaining
  count, delete, Clear completed confirm/focus, reload persistence, JSON export
  download, import replacement with confirmation and reload, plus 320px no
  horizontal overflow. Zero console errors, page errors, failed requests, CSP
  violations, or external requests occurred during app use.
- **Response-header limits:** GitHub Pages sends HSTS automatically
  (`Strict-Transport-Security: max-age=31556952`) and `Cache-Control: max-age=600`
  for all responses, including assets. It does not send the preview CSP response
  header, `X-Content-Type-Options` (`nosniff`), `X-Frame-Options`,
  `Permissions-Policy`, or COOP/CORP, and it does not support custom immutable
  caching. Production still receives the meta CSP, `theme-color`, static
  referrer policy, and the self-hosted font preload. Full response-header parity
  requires a fronting proxy/CDN and is out of scope.
- **Intentionally skipped for the private Pages deployment:** canonical link,
  `public/sitemap.xml`, `robots.txt` `Sitemap:` line, SPA catch-all rewrite, host
  config files, and full response-header parity without a proxying CDN.

## Accessibility and preview hardening

- The Field Ledger design uses self-hosted Atkinson Hyperlegible Next (with OFL
  license), a 232px pine rail plus paper work column (max 920px, sharp 8px sheet
  radius, hard offset shadow), highlight-selected filters, a custom square
  checkbox, native progress colors, and `content-visibility: auto` on task rows
  (editing rows override to `visible`). Controls use `--control-border`/
  `--control-border-hover` (≥3:1 contrast), inputs use `:focus-visible` outlines
  (no `outline: none`), and `[aria-invalid="true"]` switches to danger styles;
  lighter `--border` is decorative only. Touch controls use
  `touch-action: manipulation` and an intentional tap highlight; fine pointers
  get `overscroll-behavior: none`; headings/supporting text use `text-wrap:
  balance`/`pretty`; counts use `tabular-nums`; `theme-color` matches the page
  background. Forced-colors selected filter styling uses
  `.task-filters__btn[aria-pressed="true"]::after` inset 2px ring with
  `2px solid Highlight` border and `border-radius: calc(var(--radius-control) - 2px)`
  plus `position: relative` on `.task-filters__btn`; explicit
  `.task-filters__btn:focus-visible { outline: 2px solid Highlight;
  outline-offset: 2px; }` keeps selected indicator and keyboard focus outline
  distinct (checkbox forced-colors `appearance: auto` unchanged).
- Filter controls are native buttons in a `role="group"` labelled **Filter tasks**
  with `aria-pressed` selected state and keyboard operation. Search is a labelled
  `type="search"` input (native cancel button hidden so only the custom **Clear**
  button shows); `#clear-search-btn` is hidden when empty and has
  `aria-label="Clear Search"`. There is no `/` shortcut (WCAG 2.1.4); Escape
  clears a non-empty query (ignoring IME composition) and focuses search when
  used there. `#task-progress` uses native `<progress>` with DOM `value`/`max`
  and an `aria-hidden` visible label, and is hidden when there are no tasks; it
  is not a live region. `#undo-btn` has a contextual aria-label (`Undo delete`,
  `Undo clear completed`, `Undo import`) and sits beside `#status` outside the
  live region.
- Inline editing uses labels `Edit task: <text>`, `Save "<text>"`, and
  `Cancel editing "<text>"`; the input has `name="edit-task"`, Enter saves,
  Escape cancels (unless composing), and blank edits show an inline
  `.task__editor-error` and `aria-invalid` while staying open. An editing row
  omits the checkbox, Delete, and Edit controls so it cannot trigger them
  accidentally. Editing that no longer matches the active filter/search removes
  its row and uses `focusAdjacentRow(row, ".task__edit")` (skipping editing rows)
  to focus the next/previous visible Edit button or the task input.
- Add-form errors render inline in `#task-error` (with `aria-describedby` on
  `#task-input`); the form uses `novalidate`. `#status` remains the global polite
  live region; field errors have their own inline live regions and are not
  duplicated in `#status`. Errors persist and non-error statuses auto-clear after
  4 s. Undo statuses and the Undo button clear together after 8 s
  (`UNDO_TIMEOUT_MS`), pausing while `.status-row` is hovered or focused; if
  focus was inside `.status-row`, clearing moves it to `#task-input`.
  Delete/clear/import success copy includes `Undo available.`; restore messages
  are `Task restored.`, `Restored N completed task(s).`, and `Previous list
  restored.`. The remaining count and progress label are plain visible text (not
  live regions).
- Focus management uses shared `focusAdjacentRow(row, selector)` for delete,
  toggle, and edit leaving a view: later siblings, then earlier siblings
  (skipping editing rows that lack the requested control), then `#task-input`.
  Clear focuses the input; edit restores focus to Edit; undo focuses the task
  input; disabling Clear Completed while focused moves focus to the input.
- Initial focus stays on the document (no `autofocus`), so the first Tab reaches
  the task input.
- Buttons, filter controls, Edit/Delete, labels, editor controls, task/search
  inputs, visible Clear Search, and visible Undo meet 44 px targets (48 px on
  coarse pointers); disabled Clear Completed stays readable without opacity
  dimming; motion respects `prefers-reduced-motion`.
- `npm run preview` serves real 404s, sends security headers (CSP,
  `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`,
  `Permissions-Policy`, COOP, CORP), caches `/assets/*` (including the hashed
  font) immutably, and serves HTML with `no-cache`. The CSP allows same-origin
  scripts, styles, and fonts only: no inline scripts/styles/handlers or external
  CDNs, and `data:` URLs only for images (favicon and checkbox check). `npm run
  dev` does not apply these rules.
- `preview-hardening.js` is the source of truth for the CSP directives, header
  constants, and base-path/CSP/preview helpers. The build injects a CSP meta tag
  (without `frame-ancestors`) and rewrites the base placeholder in `404.html`;
  the preview server adds the full header policy and base-aware routing.
- `vite preview` is not a production server. GitHub Pages provides HSTS
  automatically, but not the preview CSP response header, `nosniff`,
  `X-Frame-Options`, `Permissions-Policy`, COOP/CORP, or immutable `/assets/*`
  caching; full header parity needs a fronting proxy/CDN.

## Data conventions

- Stored value: JSON array of `{ id, text, done }` under `project-checklist:v1`.
- Export payload: `{ version: 1, exportedAt, tasks: [{ text, done }] }`.
- Import accepts an exported object or a plain array; task text is trimmed and
  capped at 200 characters, and `done` is coerced to a boolean.
- `parseImport` classifies failures as `unsupported-version`, `too-many-tasks`,
  or `invalid`.
- Imported file size limit: 1 MiB.
- Task limit: `MAX_TASKS` (1,000); additions are blocked before state changes.
- `updateTaskText(tasks, id, rawText)` immutably updates matching text, trims and
  caps at 200 characters, preserves `id`/`done`, and returns `null` for unknown
  ids or blank input.
- `filterTasks(tasks, filter, query)` returns a filtered array for `all`,
  `active`, or `done` combined with optional trimmed case-insensitive substring
  search, without mutating the full `tasks` array. `matchesTask(task, filter,
  query)` applies the same rules to one task. The active filter starts from
  `?filter=active|done` (invalid/absent → `all`; invalid values normalize to
  `all` and the invalid param is removed while preserving other params/hash), is
  synced with `history.replaceState` (preserving base path/other params; `all`
  removes the param), and responds to `popstate`. `handleFilterPopstate()` only
  calls `syncFilterToUrl()` when the raw `filter` query param differs from the
  normalized filter, avoiding redundant `replaceState` on normal popstate. The
  search query (`""` default) stays in memory and resets on reload.
- `getTaskStats(tasks)` returns `{ total, completed, remaining }` in one pass;
  `countRemaining(tasks)` counts all incomplete tasks regardless of active
  filter/search; `setTaskDone(tasks, id, done)` immutably updates a task or
  returns `null` for invalid/unknown input; `removeCompleted(tasks)` returns a
  new array containing only incomplete tasks.
- Progress uses full-list `getTaskStats` counts; undo snapshots (`pendingUndo`)
  are in-memory one-level task arrays for 8 seconds using monotonic
  `performance.now()` (paused while the status row is hovered/focused) and are
  never stored. Import error copy explains the fix and uses `1&nbsp;MiB` for the
  size limit.
- Unreadable data is backed up to `project-checklist:v1:backup` only if no backup
  exists; an existing backup is preserved (first backup wins).
- Bump or version the storage key if the task shape changes.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Field Ledger page shell, all element IDs, search/filter/progress/undo controls, inline error regions, font preload, and static meta tags |
| `src/main.js` | DOM wiring, rendering, editing, search, filters, URL sync, counts, progress, undo, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, update/filter/search/stats/set-done/count/remove helpers, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Field Ledger stylesheet (self-hosted font, ≥3:1 control borders, custom checkbox, rail/work layout, search/progress/editor/filter/count/undo/disabled styles, touch/overscroll, reduced-motion support) |
| `src/assets/fonts/` | Self-hosted Atkinson Hyperlegible Next WOFF2 and OFL license |
| `tests/tasks.test.js` | Unit tests for task rules, helper functions, add validation, and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `tests/preview-hardening.test.js` | Unit tests for base paths, CSP/security-header/preview helpers, and private indexing files |
| `tests/tasks.bench.js` | Optional Vitest/Tinybench micro-benchmarks for task helpers on 1,000 tasks |
| `e2e/` | 13 Playwright specs covering keyboard, editing, counts, clearing, filters, search/progress/undo, regressions, persistence, import/export, preview hardening, styles, responsive UX, and deployment files |
| `playwright.config.js` | Chromium E2E config; builds fresh preview on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Copied to the build root; private indexing (`Disallow: /`) |
| `public/404.html` | Static not-found page, copied to the build root; base-aware home link |
| `preview-hardening.js` | Shared base/CSP/security-header/preview helpers and the preview hardening plugin; `resolveExistingFile()` verifies realpath containment to reject symlinks escaping `dist` (preview-only) |
| `vite.config.js` | Sets `base` from `BASE_PATH`, registers preview hardening, scopes Vitest |
| `.github/workflows/deploy.yml` | GitHub Pages verify-then-deploy workflow with pinned actions, Node 24, and timeouts |
| `package.json` | Scripts, dev dependencies (Playwright, Vite, Vitest), and Node engines `^22.12.0 || >=24.0.0` |
| `.gitignore` | Ignores `node_modules/`, `dist/`, local files, and Playwright output |
| `changelog.md` | Optimization baseline, OPT-02..09 results, and OPT-08 baseline/Phase 1–4 measurements |
| `README.md` | User-facing overview, usage, commands, and deployment notes |
| `todo.md` | Completed backlog record and remaining manual checks |
| `AGENTS.md` | Repository conventions for future agents |

Generated folders (`node_modules/`, `dist/`, `test-results/`,
`playwright-report/`) are not edited by hand.

## How to run it

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually <http://localhost:5173>).

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build into `dist/` (honors `BASE_PATH`, default `/`) |
| `npm run preview` | Serve the built `dist/` locally (honors `BASE_PATH`) |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:bench` | Run the standalone Vitest benchmark suite (`-- --reporter=verbose` to print tables) |
| `npm run test:e2e` | Build and run the Chromium Playwright suite against preview on port 4174 (honors `BASE_PATH`) |

Install the Playwright browser once per machine with
`npx playwright install chromium` before the first E2E run.

For a subpath build (for example `/project-checklist/`), set `BASE_PATH` before
building or testing, such as `BASE_PATH=/project-checklist/ npm run build`. In
PowerShell, set `$env:BASE_PATH = '/project-checklist/'` first.

## Performance

Optimization work is complete. See [changelog.md](changelog.md) for the baseline
and OPT-02..09 measurements. Inline-edit open time dropped from ~44 ms to
~2.2 ms (~95% faster) by replacing only the affected row instead of re-rendering
the full list. In OPT-06, search input events took 1.4 ms for a narrow query and
7.3–7.6 ms for a worst-case all-match query over 1,000 tasks, in line with
filter rendering (~8 ms); undo restore of a 1,000-task list took 41.6–44.8 ms.
In OPT-07, the Field Ledger redesign added a 33.99 KB self-hosted font and
`content-visibility: auto`; on a 1,000-task preview, median load wall time was
~177 ms, narrow search ~2.2 ms, all-match search ~8.2 ms, and first toggle
~1.3 ms. OPT-08 Phase 0 re-baselined the current build (assets unchanged, depends
missing only expected optional platform packages, zero audit findings, 0 CLS);
full-list filter/search render remained the main 1,000-task cost (9–16 ms).
Phase 1 shared the search predicate and import parsing and added Vitest
benchmarks (`npm run test:bench`); Phase 2 added keyed row reuse in
`renderTasks()`, cutting same-harness 1,000-task medians to 0.7 ms for all-match
search, 4.1–7.1 ms for filters, 0.8 ms for clearing search, 2.7 ms for undo
delete, and 4.0 ms for clearing 500 completed tasks, with no visual or behavior
regression. Phase 3 measured zero CLS/layout shifts and a loaded preloaded font
with no fallback-metric change needed, localStorage save at 0.2 ms median (46 KB
payload, no debounce added), and export click 1.9 ms / 1,000-task import 72 ms
wall. Phase 4 final verification reconfirmed 88/88 unit tests, 3/3 benchmark
groups, 62/62 E2E at root and subpath, 0 CLS, and final asset totals of
32,110 / 10,339 B root (32,200 / 10,364 B subpath) excluding WOFF2, all within
budgets. OPT-09 (this pass): root build excl. WOFF2 32,687 B raw / 10,528 B
gzip; subpath 32,777 / 10,557; latest bench `setTaskDone` 0.0037 ms,
`updateTaskText` 0.0038 ms; temp 20k-iteration microbench over 1,000 tasks:
map-based replacement ~215 ms vs `findIndex`+`slice` ~75 ms; export preserves
persistent error; invalid `?filter=` normalizes to All; forced-colors selected
filter ring + focus outline; undo timer uses `performance.now()`; preview
realpath containment; `renderTasks` prunes id-Set only on tasks-array reference
change; `getCurrentStats()` caches `getTaskStats` by tasks ref; `findRow` uses
connected `rowCache` row fast path with query fallback; dead `#status` checks
removed. No CrUX field data is available, so measurements are lab-only. Final
asset sizes, full tables, and test counts are recorded in `changelog.md`.

## Remaining work

- Complete manual screen-reader and real-device checks. The suggested devices,
  assistive technologies, and recording fields are listed in `todo.md`; no further
  in-app features or fixes are currently scheduled.
