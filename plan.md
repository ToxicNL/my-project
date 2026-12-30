# One-Page Project Checklist (Vite) — Plan

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add task**). Blank
  submissions and tasks beyond the 1,000-task limit are rejected with an inline
  error that is announced to assistive technology.
- Edit task text in place with the per-row **Edit** button and inline Save/Cancel
  editor. Enter saves, Escape cancels, and blank edits are rejected with an
  announced error while staying in edit mode.
- Check a task off, or delete it. Add, edit, delete, clear, and import results
  are announced through the status live region.
- Filter tasks with native **All / Active / Done** buttons (`aria-pressed`).
  Filtering changes only the visible rows; the full list stays in memory and
  storage, and each filter has a distinct empty state.
- Show a visible remaining-task count (`N task(s) left`) across all incomplete
  tasks, regardless of the active filter.
- Clear completed tasks after confirmation, preserving active tasks and focusing
  the input; the button is count-aware and disabled when nothing is completed.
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

All previously planned in-app features (edit in place, filters/remaining count,
and clear completed) are now implemented; no additional in-app features are
scheduled.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, all element IDs, filter controls, and static meta tags |
| `src/main.js` | DOM wiring, rendering, editing, filters, counts, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, update/filter/count/remove helpers, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Styling (single stylesheet, ≥3:1 control borders, editor/filter/count/disabled styles, reduced-motion support) |
| `tests/tasks.test.js` | Unit tests for task rules, helper functions, add validation, and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `tests/preview-hardening.test.js` | Unit tests for base paths, CSP/preview helpers, and private indexing files |
| `e2e/` | Playwright browser tests for keyboard, editing, counts, clearing, filters, persistence, import/export, and preview hardening |
| `playwright.config.js` | Chromium E2E config; builds fresh preview on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Copied to the build root; private indexing (`Disallow: /`) |
| `public/404.html` | Static not-found page, copied to the build root; base-aware home link |
| `preview-hardening.js` | Shared base/CSP/preview helpers and the preview hardening plugin |
| `vite.config.js` | Sets `base` from `BASE_PATH`, registers preview hardening, scopes Vitest |
| `.github/workflows/deploy.yml` | GitHub Pages build and deployment workflow |
| `package.json` | Scripts and dev dependencies (Playwright, Vite, Vitest) |
| `.gitignore` | Ignores `node_modules/`, `dist/`, local files, Playwright output |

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
- `filterTasks(tasks, filter)` returns a filtered array for `all`, `active`, or
  `done` without mutating the full `tasks` array. The active filter is derived UI
  state, defaults to `all`, and resets on reload.
- `countRemaining(tasks)` counts all incomplete tasks regardless of the active
  filter; `removeCompleted(tasks)` returns a new array containing only incomplete
  tasks.
- Unreadable data is backed up to `project-checklist:v1:backup` only if no backup
  exists; an existing backup is preserved (first backup wins).
- Bump or version the storage key if the task shape changes.

## Accessibility and preview hardening

- The task input, `.btn` controls, filter buttons, and inline editor use
  `--control-border`/`--control-border-hover` (≥3:1 contrast), with selected
  filter/primary actions using accent styles; lighter `--border` is decorative
  only.
- Filter controls are native buttons in a `role="group"` labelled **Filter tasks**
  with `aria-pressed` selected state and keyboard operation.
- Inline editing uses labels `Edit task: <text>`, `Save "<text>"`, and
  `Cancel editing "<text>"`; Enter saves, Escape cancels, and blank edits show an
  error status and `aria-invalid` while staying open. An editing row omits the
  checkbox, Delete, and Edit controls so it cannot trigger them accidentally.
- `#status` is the single polite live region; errors persist and non-error
  statuses auto-clear. The remaining count is plain visible text (not a live
  region).
- Focus management: delete moves to the next/previous checkbox or the input;
  toggle moves focus when the row leaves the active filter; clear moves focus to
  the input; edit restores focus to Edit; disabling Clear completed while focused
  moves focus to the input.
- Initial focus stays on the document (no `autofocus`), so the first Tab reaches
  the task input.
- Buttons, filter controls, Edit/Delete, labels, and editor controls meet 44 px
  targets (48 px on coarse pointers); disabled Clear completed stays readable
  without opacity dimming; motion respects `prefers-reduced-motion`.
- `npm run preview` serves real 404s, sends CSP and security headers, caches
  `/assets/*` immutably, and serves HTML with `no-cache`. The CSP allows
  same-origin scripts and styles only: no inline scripts/styles/handlers or
  external CDNs, and `data:` URLs only for images. `npm run dev` does not apply
  these rules.
- `preview-hardening.js` is the source of truth for the CSP directives and
  base-path/CSP/preview helpers. The build injects a CSP meta tag (without
  `frame-ancestors`) and rewrites the base placeholder in `404.html`; the
  preview server adds the full header policy and base-aware routing.
- `vite preview` is not a production server. GitHub Pages receives the meta CSP
  and referrer policy but cannot mirror custom response headers, HSTS, or custom
  caching; full header parity requires a fronting proxy/CDN.

## Deployment (GitHub Pages)

- Hosting platform: **GitHub Pages**. Root hosting (`/`) is the default; subpath
  project sites are supported through `BASE_PATH` (supplied by
  `actions/configure-pages` in CI).
- Private indexing: `index.html` and `404.html` carry `robots: noindex`;
  `robots.txt` uses `Disallow: /`. No canonical link, sitemap, or `Sitemap:` line
  is added because the site is intentionally private.
- `.github/workflows/deploy.yml` deploys on pushes to `main` and manual
  `workflow_dispatch`: configures Pages, runs `npm ci`, builds with the Pages
  base path, uploads `dist/`, and deploys via the Pages actions. No SPA catch-all
  rewrite and no host config files (`_headers`/`_redirects`) are emitted.
- GitHub Pages cannot set custom response headers. Production gets the meta CSP
  and static referrer policy, but not the preview CSP header, `nosniff`,
  `X-Frame-Options`, HSTS, or custom caching. A fronting proxy/CDN would be
  needed for full response-header parity and is out of scope.
- `noindex` and `Disallow: /` discourage indexing but do not restrict access.
- Live deployment: <https://toxicnl.github.io/my-project/> (default GitHub
  Pages project URL; no custom domain configured). Repository **Settings → Pages
  → Source** is **GitHub Actions**; pushes to `main` and manual dispatch deploy
  through `.github/workflows/deploy.yml`.

## Status

Implemented and verified in the app:

- Add/check/delete, reload persistence, JSON export, and validated import with
  confirmation.
- Blank and over-limit task validation with `aria-invalid` and announced error
  messages; add/delete success statuses never overwrite storage failures.
- Inline edit in place with helper validation, Enter/Escape/Save/Cancel, blank
  edit error, persisted edits, storage-failure handling, and restoring focus.
- Filter controls (All/Active/Done), filtered rendering with distinct empty
  states, integration with add/toggle/delete/edit/import/clear/storage sync,
  focus movement, and default All on reload.
- Remaining-task count and count-aware Clear completed button with confirmation,
  bulk removal, focus management, and storage-failure handling.
- Styles for filters, count, editor, actions, disabled state, contrast tokens,
  focus-visible states, target sizes, and reduced motion.
- Keyboard flow verified on the preview build; no console errors, exceptions,
  or CSP violations.
- `npm test` passes all 75 unit tests (3 files); `npm run test:e2e` passes all 39
  Playwright Chromium tests at the default root and with
  `BASE_PATH=/project-checklist/`; `npm run build` succeeds.

Live deployment and verification (2026-12-30):

- Deployed at <https://toxicnl.github.io/my-project/> from `main` via
  **Actions → Deploy to GitHub Pages** (workflow run `52694497112`, success).
  The production origin uses the default project Pages URL; no custom domain is
  configured.
- Live checks passed (HTTP checks plus 48/48 browser checks): `/my-project`
  301-redirects to `/my-project/`; the page and hashed assets return `200` under
  `/my-project/assets/...`; unknown paths return `404` with the static "Page not
  found" body and `/my-project/` home link.
- Live head has the build-injected CSP meta (same-origin scripts/styles, `data:`
  images only, no `frame-ancestors`), `robots: noindex`, and
  `referrer: strict-origin-when-cross-origin`, with no canonical link;
  `robots.txt` returns `200` with `Disallow: /` and no `Sitemap` line. GitHub
  Pages sends HSTS but no CSP header, `nosniff`, `X-Frame-Options`, or custom
  cache rules (assets use `Cache-Control: max-age=600`).
- Live smoke test passed: initial focus/Tab, add, checkbox/Space toggle, inline
  edit, All/Active/Done filters with empty state, remaining count, delete, Clear
  completed confirm/focus, reload persistence, JSON export download, import
  replacement with confirmation and reload, plus 320px no horizontal overflow.
  Zero console errors, page errors, failed requests, CSP violations, or external
  requests during app use.

Still pending:

- Complete manual screen-reader and real-device checks.

Intentionally skipped for the private GitHub Pages deployment: canonical link,
`public/sitemap.xml`, `robots.txt` Sitemap line, SPA catch-all rewrite, host
config files, and full response-header parity without a proxying CDN.

## Optimization baseline

Measured at commit `35e74d9` with a temporary Playwright/Chromium audit script
against fresh `vite preview` builds on port 4175 (temp script removed after
audit). Headless Chromium did not expose `performance` paint entries, so load
timings are Navigation Timing plus a rAF check when all 1,000 rows are rendered;
interaction timings are synchronous in-page `performance.now()` medians of 3
runs (5 for toggles).

| Metric | Root `/` | Subpath `/project-checklist/` |
| --- | --- | --- |
| Build raw / gzip total | 22,233 / 7,558 B | 22,287 / 7,571 B |
| `index.html` raw / gzip | 3,797 / 1,343 B | 3,833 / 1,349 B |
| JS raw / gzip | 11,447 / 3,977 B | 11,447 / 3,977 B |
| CSS raw / gzip | 6,520 / 1,919 B | 6,520 / 1,919 B |
| Empty page DOMContentLoaded / load | 44.4 / 44.5 ms | 23.5 / 24.9 ms |
| 1,000-row render-ready (rAF) / DCL | 96.6 / 56.7 ms | 93.8 / 40.1 ms |
| Toggle 1 task (median) | 0.3 ms | 0.3 ms |
| Filter All render 1,000 rows (median) | 7.7 ms | 8.2 ms |
| Filter Active render 999 rows (median) | 7.7 ms | 8.6 ms |
| Open inline edit (median) | 43.9 ms | 44.2 ms |
| Delete 1 task | 2.1 ms | 2.1 ms |

Quality baseline: preview returns `200`, CSP/security headers, immutable `/assets/*`
cache and `no-cache` HTML; unknown paths return `404`; zero console errors,
exceptions, failed requests, CSP violations, external requests, or unlabeled
visible controls; all contrast ratios pass (text 15.7:1, muted 4.96:1, control
border 3.9:1, placeholder 4.83:1, accent 5.17:1, danger 6.47:1, success 5.02:1).

Findings:

- Opening the inline editor on a 1,000-task list is the main hotspot (~44 ms)
  because it re-renders the full list; filter rendering (~8 ms), toggles (~0.3 ms),
  and deletes (~2 ms) are already fast. OPT-02 should target the edit-open path
  with a low-risk fix and compare against this baseline.
- Root and subpath builds have matching behavior; only HTML/404 sizes differ by
  the base-path prefix.
- No accessibility/markup regressions were detected by the automated baseline;
  manual screen-reader/device checks remain external.

### OPT-02 result

Opening and cancelling the inline editor now replace only the affected row
instead of re-rendering the full list. Only one row stays in edit mode when
switching between tasks. After the change (1,000-task in-page medians):

| Metric | Root `/` | Subpath `/project-checklist/` | Baseline |
| --- | --- | --- | --- |
| Open inline edit (median) | 2.4 ms | 2.1 ms | 43.9 / 44.2 ms |
| Cancel inline edit (median) | 1.5 ms | 1.5 ms | not measured |
| Filter All render 1,000 rows | 7.4 ms | 7.4 ms | 7.7 / 8.2 ms |
| Filter Active render 999 rows | 7.9 ms | 7.5 ms | 7.7 / 8.6 ms |
| Toggle 1 task | 0.4 ms | 0.4 ms | 0.3 ms |
| Delete 1 task | 1.9 ms | 2.0 ms | 2.1 ms |

The first edit-open iteration was cold (~35 ms); the median uses the warm
iterations. Render-ready times (106.8 / 121.6 ms) are within run-to-run noise of
the baseline, and the full Playwright suite passed 31 tests at this commit.

### OPT-03 result

Consolidated the duplicated `.task__edit`/`.task__delete` base styles into a
shared button rule, grouped their `:focus-visible` rule, and kept hover colors
separate. No dead selectors remained after the audit.

| Asset (root, exact bytes) | Baseline | After OPT-03 |
| --- | --- | --- |
| CSS raw / gzip | 6,520 / 1,919 B | 6,175 / 1,908 B |
| JS raw / gzip (after OPT-02) | 11,447 / 3,977 B | 11,559 / 4,014 B |
| Total raw / gzip | 22,233 / 7,558 B | 22,000 / 7,582 B |
| Subpath total raw / gzip | 22,287 / 7,571 B | 22,054 / 7,595 B |

JS grew slightly from the targeted edit helper; CSS shrank by 345 raw bytes.
New `e2e/styles.spec.js` (5 tests) verifies contrast ratios, the 44 px desktop
and 48 px coarse-pointer targets, keyboard focus-visible outlines, and
reduced-motion behavior. `npm test` passes 75 tests and `npm run test:e2e`
passes 36 tests; existing preview-hardening specs still confirm CSP-compatible
assets with immutable `/assets/*` caching.

### OPT-04 result

- Below 440px, normal task rows now wrap: `.task__actions` stacks below the
  full-width task text, so long 200-character tasks use the mobile width instead
  of a ~110px label column. Desktop layouts are unchanged.
- `e2e/ux.spec.js` adds 3 tests (39 E2E tests across 11 specs): no horizontal
  overflow and long-task wrapping at 320/768/1280px, Tab order through form,
  filters, task controls, and footer actions, and status wrapping at 320px.

### OPT-05 final quality gate

Reran the final audit against fresh root and subpath preview builds on port 4178
with the temporary script removed afterwards (measured at `b144e89`):

| Metric | Baseline root / subpath | Final root / subpath |
| --- | --- | --- |
| Build raw / gzip total | 22,233 / 7,558 B; 22,287 / 7,571 B | 22,105 / 7,611 B; 22,159 / 7,624 B |
| `index.html` raw / gzip | 3,797 / 1,343 B; 3,833 / 1,349 B | 3,797 / 1,344 B; 3,833 / 1,350 B |
| JS raw / gzip | 11,447 / 3,977 B (both) | 11,559 / 4,014 B (both) |
| CSS raw / gzip | 6,520 / 1,919 B (both) | 6,280 / 1,934 B (both) |
| Empty DCL / load | 44.4 / 44.5 ms; 23.5 / 24.9 ms | 44.4 / 44.5 ms; 41.9 / 41.9 ms |
| 1,000-row render-ready / DCL | 96.6 / 56.7 ms; 93.8 / 40.1 ms | 97.0 / 56.4 ms; 102.2 / 43.0 ms |
| Toggle 1 task (median) | 0.3 ms; 0.3 ms | 0.3 ms; 0.5 ms |
| Filter All render 1,000 rows (median) | 7.7 ms; 8.2 ms | 7.4 ms; 8.8 ms |
| Filter Active render 999 rows (median) | 7.7 ms; 8.6 ms | 7.4 ms; 8.0 ms |
| Open inline edit (median) | 43.9 ms; 44.2 ms | 2.3 ms; 2.4 ms |
| Cancel inline edit (median) | not measured | 2.1 ms; 2.0 ms |
| Delete 1 task | 2.1 ms; 2.1 ms | 2.0 ms; 2.3 ms |

Results:

- Edit open dropped ~95% (43.9 → 2.3 ms root; 44.2 → 2.4 ms subpath) by
  replacing only the affected rows instead of re-rendering the full list.
  Filter, toggle, delete, and load timings stayed within noise.
- CSS raw size dropped by 240 B from the baseline (6,520 → 6,280 B); gzip is
  +15 B vs baseline because OPT-04 added mobile stacking rules (OPT-03 alone
  was 6,175 / 1,908 B). JS grew by 112 B raw / 37 B gzip for the targeted edit
  replacement and helper. Total root raw size is 128 B smaller; gzip is 53 B
  larger than baseline.
- Final preview and quality checks pass for root and subpath: `200`, full CSP
  and security headers, HTML `no-cache`, immutable `/assets/*`, real `404`s,
  `robots.txt` private, no canonical/sitemap, CSP meta synced with headers,
  zero console/page/request/CSP issues, zero unlabeled visible controls, and
  unchanged passing contrast ratios (text 15.7:1, muted 4.96:1, control border
  3.9:1, placeholder 4.83:1, accent 5.17:1, danger 6.47:1, success 5.02:1).
- Final verification: `npm test` passes **75/75** unit tests (3 files);
  `npm run test:e2e` passes **39/39** tests across 11 specs at the default root
  and with `BASE_PATH=/project-checklist/`; `npm run build` succeeds.
  No regressions found; optimization is complete. Remaining work is external
  deployment and manual assistive-technology/device checks.

## Possible next steps (not scheduled)

All previously unscheduled in-app items — edit in place, filters with a
remaining-task count, and clear completed — are implemented. No additional
in-app features are scheduled; see the external production and manual-check
items above.
