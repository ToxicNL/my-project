# One-Page Project Checklist (Vite) — Plan

## Current status

- **Live site:** <https://toxicnl.github.io/my-project/> (default GitHub Pages
  project URL; no custom domain configured; Pages source is **GitHub Actions**).
- **Implementation:** all planned in-app features (including search, progress,
  and one-level undo), UI/accessibility work, and optimization are complete. No
  additional in-app features are scheduled.
- **Verification:** `npm test` passes 85/85 unit tests (3 files);
  `npm run test:e2e` passes 49/49 Playwright Chromium tests (12 specs) at the
  default root and with `BASE_PATH=/project-checklist/`; `npm run build`
  succeeds. The live site remains the earlier verified build (HTTP checks and
  48/48 live browser checks on 2026-12-30) until the next push to `main`; the
  new local changes are verified by the test suite.
- **Pending:** manual screen-reader and real-device checks (see `todo.md`).
- **Related docs:** [README.md](README.md) covers usage and commands;
  [changelog.md](changelog.md) records the optimization baseline and OPT-02..06
  results; [todo.md](todo.md) tracks remaining manual checks.

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add task**). Blank
  submissions and tasks beyond the 1,000-task limit are rejected with an inline
  error that is announced to assistive technology.
- Edit task text in place with the per-row **Edit** button and inline Save/Cancel
  editor. Enter saves, Escape cancels, and blank edits are rejected with an
  announced error while staying in edit mode.
- Check a task off, or delete it. Add, edit, delete, clear, import, and undo
  results are announced through the status live region.
- Search tasks as you type with a labelled search field: case-insensitive,
  trimmed substring matching combined with filters. `/` focuses search, Escape
  clears a non-empty query, and a Clear button appears while the query is
  non-empty. Search only changes visible rows; the full list stays in memory and
  storage.
- Filter tasks with native **All / Active / Done** buttons (`aria-pressed`).
  Filtering and searching change only the visible rows; each filter has a
  distinct empty state, and a non-matching search shows `No tasks match your
  search.`.
- Show a visible remaining-task count (`N task(s) left`) and a native progress
  bar with `X of Y done`. Both use full-list counts regardless of active
  filter/search; progress is hidden when there are no tasks.
- Undo a successful delete, clear completed, or import replace within 8 seconds
  using the Undo button beside the status message. Only one level is kept in
  memory and it is not persisted; other actions, storage sync, reload, or
  closing the tab discard it. Filter/search changes keep it.
- Clear completed tasks after confirmation, preserving active tasks and focusing
  the input; the button is count-aware and disabled when nothing is completed.
  The confirm copy is `Clear N completed task(s)?` (no "can't be undone" because
  Undo is offered).
- Auto-save tasks and their checked state in the browser (`localStorage`, key
  `project-checklist:v1`), so the list survives closing and reopening the page.
- Keep other open tabs in sync through the browser's `storage` event.
- **Export** the list to a JSON file (`project-checklist-YYYY-MM-DD.json`).
- **Import** a previously exported JSON file, replacing the current list after a
  confirmation prompt. Invalid, unsupported-version, too-many-tasks, or oversized
  files are rejected with an inline message and leave the current list untouched.
- If saved data is ever unreadable, back it up under
  `project-checklist:v1:backup` only when no backup exists (existing backups are
  preserved), and show an error rather than silently discarding it.

### Deliberately out of scope for now

- Accounts, cloud sync, or a backend

## Deployment (GitHub Pages)

- **Live deployment:** <https://toxicnl.github.io/my-project/> is served from
  the default project Pages URL under `/my-project/`; no custom domain is
  configured. Repository **Settings → Pages → Source** is **GitHub Actions**.
- **Workflow:** `.github/workflows/deploy.yml` deploys on pushes to `main` and
  manual `workflow_dispatch`: configures Pages, runs `npm ci`, builds with the
  Pages base path supplied by `actions/configure-pages` as `BASE_PATH`, uploads
  `dist/`, and deploys via the Pages actions. Successful runs: `52694497112`
  (manual, `d4218c0`) and `52694917320` (push, `909228f`).
- **Hosting paths:** root hosting (`/`) is the default locally; subpath project
  sites are supported through `BASE_PATH`. No SPA catch-all rewrite and no host
  config files (`_headers`/`_redirects`) are emitted.
- **Private indexing:** `index.html` and `404.html` carry `robots: noindex`;
  `robots.txt` uses `Disallow: /`. No canonical link, sitemap, or `Sitemap:`
  line is added because the site is intentionally private. `noindex` and
  `Disallow: /` discourage indexing but do not restrict access.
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
  header, `X-Content-Type-Options` (`nosniff`), or `X-Frame-Options`, and it does
  not support custom immutable caching. Production still receives the meta CSP
  and static referrer policy. Full response-header parity requires a fronting
  proxy/CDN and is out of scope.
- **Intentionally skipped for the private Pages deployment:** canonical link,
  `public/sitemap.xml`, `robots.txt` `Sitemap:` line, SPA catch-all rewrite, host
  config files, and full response-header parity without a proxying CDN.

## Accessibility and preview hardening

- The task input, `.btn` controls, filter buttons, and inline editor use
  `--control-border`/`--control-border-hover` (≥3:1 contrast), with selected
  filter/primary actions using accent styles; lighter `--border` is decorative
  only.
- Filter controls are native buttons in a `role="group"` labelled **Filter tasks**
  with `aria-pressed` selected state and keyboard operation. Search is a labelled
  `type="search"` input; `#clear-search-btn` is hidden when empty and has
  `aria-label="Clear search"`. The `/` shortcut focuses search only when focus is
  not in an input/textarea/select/contenteditable and no modifier is held; Escape
  clears a non-empty query. `#task-progress` uses native `<progress>` with DOM
  `value`/`max` and an `aria-hidden` visible label, and is hidden when there are
  no tasks; it is not a live region. `#undo-btn` has a contextual aria-label
  (`Undo delete`, `Undo clear completed`, `Undo import`) and sits beside `#status`
  outside the live region.
- Inline editing uses labels `Edit task: <text>`, `Save "<text>"`, and
  `Cancel editing "<text>"`; Enter saves, Escape cancels, and blank edits show an
  error status and `aria-invalid` while staying open. An editing row omits the
  checkbox, Delete, and Edit controls so it cannot trigger them accidentally.
  Editing that no longer matches the active filter/search removes its row and
  moves focus to the next/previous visible Edit button or the task input.
- `#status` is the single polite live region; errors persist and non-error
  statuses auto-clear after 4 s. Undo statuses and the Undo button clear together
  after 8 s (`UNDO_TIMEOUT_MS`). Delete/clear/import success copy includes
  `Undo available.`; restore messages are `Task restored.`, `Restored N
  completed task(s).`, and `Previous list restored.`. The remaining count and
  progress label are plain visible text (not live regions).
- Focus management: delete moves to the next/previous checkbox or the input;
  toggle removes a row leaving the view and moves focus to the next/previous
  visible checkbox or input; clear focuses the input; edit restores focus to
  Edit; undo focuses the task input; disabling Clear completed while focused
  moves focus to the input.
- Initial focus stays on the document (no `autofocus`), so the first Tab reaches
  the task input.
- Buttons, filter controls, Edit/Delete, labels, editor controls, task/search
  inputs, visible Clear search, and visible Undo meet 44 px targets (48 px on
  coarse pointers); disabled Clear completed stays readable without opacity
  dimming; motion respects `prefers-reduced-motion`.
- `npm run preview` serves real 404s, sends CSP and security headers, caches
  `/assets/*` immutably, and serves HTML with `no-cache`. The CSP allows
  same-origin scripts and styles only: no inline scripts/styles/handlers or
  external CDNs, and `data:` URLs only for images. `npm run dev` does not apply
  these rules.
- `preview-hardening.js` is the source of truth for the CSP directives and
  base-path/CSP/preview helpers. The build injects a CSP meta tag (without
  `frame-ancestors`) and rewrites the base placeholder in `404.html`; the
  preview server adds the full header policy and base-aware routing.
- `vite preview` is not a production server. GitHub Pages provides HSTS
  automatically, but not the preview CSP response header, `nosniff`,
  `X-Frame-Options`, or immutable `/assets/*` caching; full header parity needs
  a fronting proxy/CDN.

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
  query)` applies the same rules to one task. The active filter (`all` default)
  and search query (`""` default) are derived UI state, not persisted, and reset
  on reload.
- `getTaskStats(tasks)` returns `{ total, completed, remaining }` in one pass;
  `countRemaining(tasks)` counts all incomplete tasks regardless of active
  filter/search; `setTaskDone(tasks, id, done)` immutably updates a task or
  returns `null` for invalid/unknown input; `removeCompleted(tasks)` returns a
  new array containing only incomplete tasks.
- Progress uses full-list `getTaskStats` counts; undo snapshots (`pendingUndo`)
  are in-memory one-level task arrays for 8 seconds and are never stored.
- Unreadable data is backed up to `project-checklist:v1:backup` only if no backup
  exists; an existing backup is preserved (first backup wins).
- Bump or version the storage key if the task shape changes.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, all element IDs, search/filter/progress/undo controls, and static meta tags |
| `src/main.js` | DOM wiring, rendering, editing, search, filters, counts, progress, undo, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, update/filter/search/stats/set-done/count/remove helpers, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Styling (single stylesheet, ≥3:1 control borders, search/progress/editor/filter/count/undo/disabled styles, reduced-motion support) |
| `tests/tasks.test.js` | Unit tests for task rules, helper functions, add validation, and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `tests/preview-hardening.test.js` | Unit tests for base paths, CSP/preview helpers, and private indexing files |
| `e2e/` | 12 Playwright specs covering keyboard, editing, counts, clearing, filters, search/progress/undo, persistence, import/export, preview hardening, styles, responsive UX, and deployment files |
| `playwright.config.js` | Chromium E2E config; builds fresh preview on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Copied to the build root; private indexing (`Disallow: /`) |
| `public/404.html` | Static not-found page, copied to the build root; base-aware home link |
| `preview-hardening.js` | Shared base/CSP/preview helpers and the preview hardening plugin |
| `vite.config.js` | Sets `base` from `BASE_PATH`, registers preview hardening, scopes Vitest |
| `.github/workflows/deploy.yml` | GitHub Pages build and deployment workflow |
| `package.json` | Scripts and dev dependencies (Playwright, Vite, Vitest) |
| `.gitignore` | Ignores `node_modules/`, `dist/`, local files, and Playwright output |
| `changelog.md` | Optimization baseline and OPT-02..06 results |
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
| `npm run test:e2e` | Build and run the Chromium Playwright suite against preview on port 4174 (honors `BASE_PATH`) |

Install the Playwright browser once per machine with
`npx playwright install chromium` before the first E2E run.

For a subpath build (for example `/project-checklist/`), set `BASE_PATH` before
building or testing, such as `BASE_PATH=/project-checklist/ npm run build`. In
PowerShell, set `$env:BASE_PATH = '/project-checklist/'` first.

## Performance

Optimization work is complete. See [changelog.md](changelog.md) for the baseline
and OPT-02..06 measurements. Inline-edit open time dropped from ~44 ms to
~2.2 ms (~95% faster) by replacing only the affected row instead of re-rendering
the full list. In OPT-06, search input events took 1.4 ms for a narrow query and
7.3–7.6 ms for a worst-case all-match query over 1,000 tasks, in line with
filter rendering (~8 ms); undo restore of a 1,000-task list took 41.6–44.8 ms.
Final asset sizes and test counts are recorded there as well.

## Remaining work

- Complete manual screen-reader and real-device checks. The suggested devices,
  assistive technologies, and recording fields are listed in `todo.md`; no further
  in-app features or fixes are currently scheduled.
