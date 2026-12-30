# Changelog

Project Checklist is complete and live at <https://toxicnl.github.io/my-project/>.
This file records the optimization baseline and the OPT-02 through OPT-09 work
in chronological order. Feature, testing, and deployment status live in
`plan.md` and `README.md`.

## Current result

- All planned in-app features (including search, progress, and one-level undo),
  optimization work, the Field Ledger design, accessibility/interface-guideline
  fixes, and CI/security hardening are complete; no additional in-app work is
  scheduled.
- Opening the inline editor on a 1,000-task list is about 95% faster than the
  baseline: 43.9 → 2.2 ms on the root build and 44.2 → 2.2 ms on the
  `/project-checklist/` subpath build, because only the affected row is replaced
  instead of re-rendering the full list. In OPT-07, `content-visibility: auto`
  keeps 1,000-task interaction medians around 2.2 ms (narrow search), 8.2 ms
  (all-match search), and 1.3 ms (first toggle).
- Final production assets (root): CSS 10,087 B raw / 2,842 B gzip; JS 16,408 /
  5,608 B; HTML 5,723 / 1,759 B; 404 443 / 273 B; robots 26 / 46 B; fonts
  33,996 B WOFF2 (already compressed). Total excluding the WOFF2: 32,687 /
  10,528 B. Subpath total excluding the WOFF2: 32,777 / 10,557 B.
- Verification: 91/91 Vitest unit tests (3 files); 66/66 Playwright Chromium
  tests (13 specs) at the default root and with `BASE_PATH=/project-checklist/`;
  `npm run build` succeeds and `npm audit` reports 0 vulnerabilities. The live
  site remains the earlier verified build (HTTP checks and 48/48 browser checks
  on 2026-12-30) until the next push to `main`; new local changes are verified
  by the test suite and deploy through the verify-gated workflow.
- Only manual screen-reader and real-device checks remain pending.

## Baseline — commit `35e74d9`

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

Quality baseline: preview returns `200`, CSP/security headers, immutable
`/assets/*` cache and `no-cache` HTML; unknown paths return `404`; zero console
errors, exceptions, failed requests, CSP violations, external requests, or
unlabeled visible controls; all contrast ratios pass (text 15.7:1, muted 4.96:1,
control border 3.9:1, placeholder 4.83:1, accent 5.17:1, danger 6.47:1, success
5.02:1).

Findings:

- Opening the inline editor on a 1,000-task list was the main hotspot (~44 ms)
  because it re-rendered the full list; filter rendering (~8 ms), toggles
  (~0.3 ms), and deletes (~2 ms) were already fast.
- Root and subpath builds had matching behavior; only HTML/404 sizes differed by
  the base-path prefix.
- No accessibility or markup regressions were detected by the automated
  baseline; manual screen-reader and device checks remain pending.

## OPT-02 — targeted inline editor updates (`f732691`)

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
iterations. Render-ready times (106.8 / 121.6 ms) were within run-to-run noise
of the baseline, and the full Playwright suite passed 31 tests at this commit.

## OPT-03 — CSS consolidation and style checks (`433eea0`)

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
reduced-motion behavior. `npm test` passed 75 tests and `npm run test:e2e`
passed 36 tests at this commit; existing preview-hardening specs still confirm
CSP-compatible assets with immutable `/assets/*` caching.

## OPT-04 — responsive layout and UX polish (`b144e89`)

- Below 440px, normal task rows now wrap: `.task__actions` stacks below the
  full-width task text, so long 200-character tasks use the mobile width instead
  of a ~110px label column. Desktop layouts are unchanged.
- `e2e/ux.spec.js` adds 3 tests (39 E2E tests across 11 specs): no horizontal
  overflow and long-task wrapping at 320/768/1280px, Tab order through form,
  filters, task controls, and footer actions, and status wrapping at 320px.

## OPT-05 — final quality gate (`d4218c0`)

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

- Edit open dropped about 95% (43.9 → 2.3 ms root; 44.2 → 2.4 ms subpath) by
  replacing only the affected rows instead of re-rendering the full list.
  Filter, toggle, delete, and load timings stayed within noise.
- CSS raw size dropped by 240 B from the baseline (6,520 → 6,280 B); gzip is
  +15 B vs baseline because OPT-04 added mobile stacking rules (OPT-03 alone was
  6,175 / 1,908 B). JS grew by 112 B raw / 37 B gzip for the targeted edit
  replacement and helper. Total root raw size is 128 B smaller; gzip is 53 B
  larger than baseline.
- Final preview and quality checks passed for root and subpath: `200`, full CSP
  and security headers, HTML `no-cache`, immutable `/assets/*`, real `404`s,
  `robots.txt` private, no canonical/sitemap, CSP meta synced with headers, zero
  console/page/request/CSP issues, zero unlabeled visible controls, and
  unchanged passing contrast ratios (text 15.7:1, muted 4.96:1, control border
  3.9:1, placeholder 4.83:1, accent 5.17:1, danger 6.47:1, success 5.02:1).
- Final verification at OPT-05: `npm test` passes **75/75** unit tests (3 files);
  `npm run test:e2e` passes **39/39** tests across 11 specs at the default root
  and with `BASE_PATH=/project-checklist/`; `npm run build` succeeds. No
  regressions were found.

## OPT-06 — search, progress, undo, and 1,000-task audit

Added task search (case-insensitive, trimmed, combined with filters and `/` /
Escape / Clear controls), a full-list progress bar (`X of Y done`, hidden when
empty), and one-level 8-second Undo for delete, clear completed, and import
replace. Refactored task helpers into single-pass stats (`getTaskStats`),
query-aware matching/filtering (`matchesTask`, `filterTasks`), and immutable
`setTaskDone`; `renderTasks` filters once and `updateEmptyState` reads the
rendered row count instead of filtering again. Merged the duplicate 440px CSS
media blocks. Storage key, export schema, and `EXPORT_VERSION` are unchanged.

Measured with a temporary Playwright/Chromium audit script against fresh
`vite preview` builds on port 4179 (root `/` and subpath `/project-checklist/`;
temp script removed afterwards). Interaction timings are synchronous in-page
`performance.now()` medians of 5 runs (3 for edit open and undo restore); the
first cold delete (about 34 ms) was excluded by the median. Page load timing
from this simpler wait-for-rows harness was not directly comparable to the
removed OPT-05 harness, so only interaction medians are compared below.

| Metric | OPT-05 root / subpath | OPT-06 root / subpath |
| --- | --- | --- |
| Build raw / gzip total | 22,105 / 7,611 B; 22,159 / 7,624 B | 26,537 / 8,719 B; 26,591 / 8,733 B |
| `index.html` raw / gzip | 3,797 / 1,344 B; 3,833 / 1,350 B | 4,935 / 1,568 B; 4,971 / 1,575 B |
| JS raw / gzip | 11,559 / 4,014 B (both) | 13,848 / 4,699 B (both) |
| CSS raw / gzip | 6,280 / 1,934 B (both) | 7,285 / 2,133 B (both) |
| Toggle 1 task (median) | 0.3 ms; 0.5 ms | 0.4 ms; 0.4 ms |
| Filter All render 1,000 rows (median) | 7.4 ms; 8.8 ms | 8.4 ms; 8.6 ms |
| Filter Active render 999 rows (median) | 7.4 ms; 8.0 ms | 8.5 ms; 8.1 ms |
| Open inline edit (median) | 2.3 ms; 2.4 ms | 2.2 ms; 2.2 ms |
| Delete 1 task (median) | 2.0 ms; 2.3 ms | 2.5 ms; 2.1 ms |
| Search input event, `Task 5` (~111 rows) | not measured | 1.4 ms; 1.4 ms |
| Search input event, `Task` (1,000 rows) | not measured | 7.3 ms; 7.6 ms |
| Undo delete, restore 1,000 rows (median) | not measured | 44.8 ms; 41.6 ms |

Results:

- Existing interactions stayed within about 1 ms of OPT-05: filter rendering
  (~8 ms for 1,000 rows), toggles (~0.4 ms), deletes (~2 ms), and inline-edit
  open (~2.2 ms) show no meaningful regression from search/progress/undo or the
  render/stat refactor.
- Search typing does not need debouncing: the narrow query rendered ~111 rows
  in 1.4 ms and the worst-case all-match query rendered 1,000 rows in 7.3 / 7.6
  ms, in line with filter rendering.
- Undo restore is a one-off destructive-action recovery; restoring the full
  1,000-task list (save, re-render, and focus the input) measured 41.6–44.8 ms.
- Bundle size grew for the new UI and logic: total raw +4,432 B / gzip +1,108 B
  root (+1,109 B gzip subpath) versus OPT-05. No dependencies were added.
- Verification: `npm test` passes **85/85** unit tests (3 files, +10 for
  `getTaskStats`, `setTaskDone`, `matchesTask`, and query-aware `filterTasks`);
  `npm run test:e2e` passes **49/49** tests across 12 specs at the default root
  and with `BASE_PATH=/project-checklist/`, including the new
  `e2e/search-progress-undo.spec.js` (10 tests) and updated existing specs.
  `npm run build` succeeds. Optimization and planned features are complete;
  only manual screen-reader and real-device checks remain pending.

## OPT-07 — Field Ledger redesign, interface audit, and hardening

Reworked the UI into the Field Ledger design: a two-column layout with a pine
rail (title, subtitle, native progress, remaining count) and a paper work
column, self-hosted Atkinson Hyperlegible Next (OFL, 33,996 B WOFF2, preloaded
and Vite-hashed), custom square checkboxes, highlight-selected filters, crisp
8px sheet corners with a hard offset shadow, and `content-visibility: auto` on
task rows (editing rows stay visible). Added `theme-color`, `touch-action:
manipulation`, `overscroll-behavior: none` for fine pointers, `text-wrap:
balance`/`pretty`, `tabular-nums`, and hidden native search cancel controls.

Fixed confirmed regressions: added `novalidate` and inline live field errors
(`#task-error`, `.task__editor-error`, `aria-describedby`/`aria-invalid`),
shared `focusAdjacentRow` skipping editing rows when delete/toggle/edit removes
focus, IME composition guards for Escape, undo timeout pausing on status-row
hover/focus with input focus fallback, and removed the `/` shortcut for WCAG
2.1.4. Applied interface-guideline updates: filter state synced to
`?filter=active|done` via `replaceState`/`popstate` (search stays ephemeral),
Title Case action labels (`Add Task`, `Clear Completed`, `Clear Search`),
placeholder ellipses/examples, actionable import/error copy, `1&nbsp;MiB`
wording, `edit-task` input name, `:focus-visible` input outlines, and
`Intl.DateTimeFormat`/`Intl.NumberFormat` for dates/counts.

Hardened preview and delivery: added `Permissions-Policy`, COOP, and CORP
preview headers (HTML and 404); added `engines.node` and a verify-gated,
SHA-pinned GitHub Actions workflow with 15-minute timeouts, Node 24,
pull-request verification, and root + `/project-checklist/` E2E runs before
deploy. No dependencies were added. Documented that `robots.txt` on a project
subpath may be ignored by crawlers (the `noindex` meta remains effective) and
that GitHub Pages cannot set the new preview headers.

Measured with a temporary Playwright/Chromium script (removed afterwards) on a
1,000-task preview at root, 3 runs (medians; ranges in parentheses):

| Metric | OPT-06 root | OPT-07 root |
| --- | --- | --- |
| Build raw / gzip total (excl. WOFF2) | 26,537 / 8,719 B | 31,271 / 10,026 B |
| WOFF2 font | not present | 33,996 B |
| `index.html` raw / gzip | 4,935 / 1,568 B | 5,723 / 1,754 B |
| CSS raw / gzip | 7,285 / 2,133 B | 9,792 / 2,776 B |
| JS raw / gzip | 13,848 / 4,699 B | 15,287 / 5,177 B |
| Load wall time (median) | not measured here | 177.4 ms (175.6–183.1) |
| Navigation DCL / load (median) | not measured here | 120.4 / 126.2 ms |
| Narrow search (1 row, median) | 1.4 ms (~111 rows) | 2.2 ms (2.1–2.4) |
| All-match search (1,000 rows, median) | 7.3 ms | 8.2 ms (7.9–8.5) |
| First checkbox toggle (median) | 0.4 ms | 1.3 ms (1.1–1.7) |
| Font loaded | no custom font | true (`document.fonts` loaded) |

- Subpath production assets: CSS 9,810 / 2,787 B; JS 15,287 / 5,177 B; HTML
  5,777 / 1,764 B; 404 461 / 280 B; robots 26 / 46 B; total excluding WOFF2
  31,361 / 10,054 B.
- Bundle growth is mostly the self-hosted 33,996 B font plus the design CSS;
  no npm dependencies were added. Interaction timings stayed within about 1 ms
  of OPT-06, and `content-visibility: auto` kept 1,000-row search/toggle work
  close to OPT-06 while the load included the new font and layout.
- Verification: `npm test` passes **86/86** unit tests (3 files, including a new
  header-constant test); `npm run test:e2e` passes **62/62** tests across 13
  specs at the default root and with `BASE_PATH=/project-checklist/`, including
  the new `e2e/regressions.spec.js` (13 tests) and updated copy/design/header
  assertions; `npm run build` succeeds; `npm audit` reports 0 vulnerabilities.
- Only manual screen-reader and real-device checks remain pending.

## OPT-08 — baseline and dependency health (Phase 0, 2026-12-30)

Established the OPT-08 lab baseline before changing code. Conditions: fresh
`vite preview` builds on `http://127.0.0.1:4174` at root and with
`BASE_PATH=/project-checklist/`; headless Playwright 1.66.1 (Chromium
161.0.8219.4); viewport 1280×800; no CPU/network throttling; new browser context
per audit; localStorage seeded with 1,000 active tasks; 3 runs per build with 5
in-page iterations per interaction; 3-run median shown, ranges in parentheses.
Load metrics use Navigation Timing plus buffered `PerformanceObserver` entries
(LCP/CLS); field CrUX data is unavailable for this private low-traffic site, so
all numbers are lab-only. A temporary audit script (gitignored under
`test-results/`, removed after the final OPT-08 audit) and a fresh preview were
used; no worker/service-worker cache was active.

| Metric | Root `/` | Subpath `/project-checklist/` |
| --- | --- | --- |
| Build raw / gzip total (excl. WOFF2) | 31,271 / 10,026 B | 31,361 / 10,054 B |
| `index.html` raw / gzip | 5,723 / 1,754 B | 5,777 / 1,764 B |
| CSS raw / gzip | 9,792 / 2,776 B | 9,810 / 2,787 B |
| JS raw / gzip | 15,287 / 5,177 B | 15,287 / 5,177 B |
| WOFF2 font | 33,996 B | 33,996 B |
| Load wall (median) | 37 ms (35–38) | 45 ms (37–50) |
| Navigation DCL / load | 30.4 / 34.9 ms | 37.1 / 42.4 ms |
| TTFB / FCP / LCP | 1.9 / 60 / 60 ms | 2.3 / 72 / 72 ms |
| CLS | 0 | 0 |
| Filter Active (1,000 rows) | 16.0 ms (14.2–16.0) | 16.3 ms (15.5–17.2) |
| Filter All (1,000 rows) | 13.9 ms (13.8–19.4) | 16.0 ms (14.3–16.0) |
| Search `task` (all-match, 1,000 rows) | 9.4 ms (9.3–10.2) | 10.7 ms (9.8–11.2) |
| Search `task 90` (narrow, 11 rows) | 0.5 ms (0.4–0.5) | 0.4 ms (0.3–0.5) |
| Search `zzzz` (no match) | 0.2 ms (0.1–0.2) | 0.1 ms (0.1–0.2) |
| Search cleared (1,000 rows) | 8.8 ms (8.1–9.8) | 8.5 ms (8.2–9.0) |
| Open inline edit | 2.0 ms (1.8–3.4) | 2.0 ms (2.0–3.6) |
| First checkbox toggle | 0.5 ms (0.4–0.5) | 0.4 ms (0.4–0.5) |
| Delete first task | 1.8 ms (1.0–2.1) | 1.7 ms (1.3–1.8) |
| Undo delete (restore 1,000 rows) | 15.0 ms (14.4–15.5) | 15.5 ms (14.9–20.4) |
| Import 1,000 tasks (file input to status) | 104 ms (102–120) | 107 ms (97–190) |
| Clear 500 completed (button to status) | 73 ms (59–82) | 79 ms (76–85) |

- Baseline findings: full-list render/search/filter (9–16 ms) and full-list
  undo/import/clear remain the visible 1,000-task costs; `content-visibility`
  already keeps narrow search, toggle, delete, and edit opening at ~0.4–2 ms.
  Load is fast on localhost with zero CLS and LCP equal to FCP at 60–72 ms; the
  font did not produce measurable layout shift in this lab run. The audit's
  root vs subpath differences are within noise except the subpath's slightly
  larger HTML and wall/load timings.
- Dependency health (Phase 0b): `npm ls --all` shows only expected unmet
  optional dependencies (platform/optional tooling for Vite/Vitest); no invalid
  or missing required packages. `npm outdated` reports nothing; `npm audit`
  reports 0 vulnerabilities. Installed devDependencies: vite 8.4.6, vitest
  5.1.2, @playwright/test 1.66.1; package-lock lockfileVersion 3 with 66
  packages and no production dependencies. Node engines
  `^22.12.0 || >=24.0.0` match CI setup (Node 24; local Node 26.12.1, npm
  11.16.0). GitHub Actions workflow pins full commit SHAs and remains
  compatible; no dependency upgrade or lockfile change is needed. The Vitest v5
  `{ bench }` fixture and `benchmark.include` configuration are available for
  Phase 1 as planned.
- Regression budgets for OPT-08: JS gzip ≤ 6 KB, CSS gzip ≤ 3 KB, HTML gzip
  ≤ 1.9 KB, font ≤ 36 KB, total excluding WOFF2 ≤ 70 KB raw; interaction medians
  must not regress beyond noise, with Phase 2 targeting full-list
  filter/search render cost.

## OPT-08 — pure helper cleanup and Vitest benchmarks (Phase 1, 2026-12-30)

- `filterTasks` now normalizes the search needle once per call and shares an
  internal `taskMatches` predicate with `matchesTask` (single-row behavior and
  all invalid-input/blank-query semantics unchanged). `parseTasks` and
  `parseImport` now share one `parseTaskData` traversal so import does not parse
  or validate the list twice; error precedence stays unsupported-version →
  too-many-tasks → invalid, and plain arrays without `version` remain accepted.
- Added equivalence/regression coverage in `tests/tasks.test.js` for every
  filter × query shape (including non-string/blank/unknown filters and malformed
  rows) and for import error precedence/normalization. Unit suite: **88/88**
  tests (3 files).
- Added `tests/tasks.bench.js` (Vitest v5 `test(..., { bench })` fixture,
  Tinybench via `bench.compare`: 1,000 tasks, 100 iterations / 500 ms per case)
  and configured `test.benchmark.include: ["tests/**/*.bench.js"]`. New command
  `npm run test:bench`; use `npm run test:bench -- --reporter=verbose` to print
  the comparison tables locally. Benchmarks are excluded from `npm test` and CI.
  Measured on Node 26.12.1 (mean ms per op; before → after, two runs):

  | Benchmark | Before | After |
  | --- | --- | --- |
  | `filterTasks` all, no query | 0.0185 | 0.0085 ms |
  | `filterTasks` active, no query | 0.0162 | 0.0073 ms |
  | `filterTasks` narrow query (`"  TASK 999 "`) | 0.0875 | 0.0581 ms |
  | `filterTasks` all-match query (`"task"`) | 0.0667 | 0.0491 ms |
  | `matchesTask` single row | 0.0001 | 0.0001 ms |
  | `setTaskDone` / `updateTaskText` | 0.0103 / 0.0111 | 0.0104 / 0.0108 ms |
  | `getTaskStats` | 0.0020 | 0.0020 ms |
  | `parseTasks` / `parseImport` | 0.2749 / 0.2633 | 0.3213 / 0.2763 ms |
  | `parseImport` including `JSON.parse` | 0.4235 | 0.4450 ms |

  `filterTasks` improved ~2.2× for unfiltered lists and ~1.3–1.5× for searched
  lists (removing per-row query normalization). Parse timings are dominated by
  generating 1,000 UUIDs; the removed duplicate traversal is structurally gone
  but below benchmark noise, so no speedup is claimed there. The benchmark run
  has run-to-run noise (one case showed ±6–7% RME); repeated-run medians stayed
  in the same range.
- Build (root): JS 15,318 / 5,197 B raw/gzip (baseline 15,287 / 5,177); total
  excl. WOFF2 31,302 / 10,048 B (baseline 31,271 / 10,026), +31 / +22 B, well
  within budget. Verification: `npm test` 88/88; `npm run test:e2e` 62/62 at
  root and with `BASE_PATH=/project-checklist/`; `npm run test:bench` 3/3
  benchmark groups pass. No dependency changes.

## OPT-08 — keyed row reuse for list rendering (Phase 2, 2026-12-30)

- `renderTasks()` now reuses cached task rows by task id instead of rebuilding
  every visible row on each filter/search render. `src/main.js` keeps a
  `rowCache` Map of `{ row, text, done, editing }`; `getTaskRow(task)` returns
  the cached `<li>` only when id, text, done, and edit state are unchanged, and
  builds a new row otherwise. Add, toggle, delete, edit open/save/cancel, import,
  storage sync, clear completed, and undo keep the cache metadata in sync or
  drop entries when rows are removed, so aria-labels, editing rows, focus
  movement, and empty-state counts keep their existing behavior. `renderTasks()`
  prunes ids no longer in `tasks`, skips DOM work when the list already matches
  the desired order, clears/replaces in one native operation for empty or small
  result sets, and otherwise removes only stale rows and inserts/moves only the
  rows that changed. No HTML, CSS, font, storage, copy, or accessibility changes;
  `content-visibility: auto` remains on rows.
- Acceptance gate met: on a fresh root preview with 1,000 seeded tasks
  (alternating done/active), headless Playwright 1.66.1 / Chromium 161, 1280×800,
  no throttling, 5 fresh-context iterations per interaction, in-page
  `performance.now()` around the DOM event dispatch, median (min–max). The
  original Phase 0 temp script was removed by an earlier Playwright
  `test-results/` clean, so this gate compares the previous `src/main.js`
  (HEAD `a3a929f`) and the new `src/main.js` under the same reconstructed script;
  Phase 0 absolute narrow/no-match values used a different harness and are not
  comparable to these same-script runs.

  | Interaction (1,000 tasks) | Before | After | Change |
  | --- | --- | --- | --- |
  | Filter Active | 11.6 ms (11.1–12.5) | 7.1 ms (6.3–7.3) | −39% |
  | Filter All | 11.4 ms (11.2–12.9) | 4.1 ms (3.9–5.3) | −64% |
  | Search `task` (all-match, 1,000 rows) | 10.3 ms (9.6–12.5) | 0.7 ms (0.6–0.8) | −93% |
  | Search `task 90` (narrow) | 2.1 ms (1.9–2.2) | 2.0 ms (1.9–2.0) | noise |
  | Search `zzzz` (no match) | 2.0 ms (1.9–2.0) | 2.0 ms (1.8–2.1) | noise |
  | Search cleared (1,000 rows) | 10.3 ms (9.7–10.3) | 0.8 ms (0.6–1.2) | −92% |
  | Open inline edit | 3.2 ms (2.7–3.5) | 2.9 ms (2.6–3.3) | noise |
  | First checkbox toggle | 1.4 ms (1.2–1.6) | 1.2 ms (1.2–1.7) | noise |
  | Delete first task | 2.0 ms (1.8–2.3) | 2.0 ms (1.8–2.1) | unchanged |
  | Undo delete | 15.0 ms (14.7–15.9) | 2.7 ms (2.6–2.9) | −82% |
  | Clear 500 completed | 9.8 ms (9.3–10.6) | 4.0 ms (3.8–4.6) | −59% |

  All-match search is the primary gate (target ≥30% faster or ≤5 ms): 0.7 ms.
  No interaction regressed beyond run noise; narrow/no-match search kept the
  same ~2 ms cost in this harness. Measurements are single-machine lab results
  with run-to-run noise (small samples, no CPU throttling); field CrUX data
  remains unavailable for this private site.
- Visual QA (frontend-design review): before/after screenshots captured from a
  fresh preview at 1280/768/320 px for empty, populated, Active filter, search
  results, search no-results, open inline editor, blank-add error, and
  status/undo states; 1280 px keyboard focus on the task input and a row Edit
  button; 320 px coarse-pointer/mobile populated layout; and 1280 px reduced
  motion. Field Ledger design reviewed before and after (pine rail, paper work
  column, Atkinson Hyperlegible Next hierarchy, yellow selected filter, square
  checkboxes, focus rings, 44/48 px targets, 320 px stacking, copy and empty/
  error text): visually indistinguishable, no intentional visual diff. 26 of
  28 PNGs are byte-identical; the two error-state captures differ by 24 pixels
  with a maximum channel delta of 2 along a control edge (subpixel rendering
  noise). Screenshots and temporary scripts live under gitignored
  `test-results/`; final cleanup happens with the Phase 4 audit.
- Build (root): JS 16,126 / 5,487 B raw/gzip (Phase 1: 15,318 / 5,197; +808 /
  +290 B); total excl. WOFF2 32,110 / 10,339 B (Phase 1: 31,302 / 10,048), still
  within the OPT-08 budgets (JS gzip ≤6 KB, total raw ≤70 KB). Verification:
  `npm test` 88/88; `npm run test:e2e` 62/62 at root and with
  `BASE_PATH=/project-checklist/` (includes contrast/style/motion, responsive
  320/768/1280, keyboard focus, editing, filters, search, undo, import/export,
  storage sync, and preview hardening); `npm run build` succeeds. No dependency
  changes.

## OPT-08 — Phase 3 measurements, no code change (2026-12-30)

- Font/CLS check: fresh root preview, headless Playwright 1.66.1 / Chromium 161,
  1280×800, no throttling, 1,000 seeded tasks. Navigation DCL 117.5 ms / load
  123.2 ms, TTFB 7.9 ms, FCP = LCP 172 ms, CLS **0** with **0** `layout-shift`
  entries. The WOFF2 font request started at 62.9 ms and finished at 70.1 ms
  (7.2 ms, 34,296 B transfer / 33,996 B encoded), `document.fonts.status` was
  `loaded` and `document.fonts.check('16px "Atkinson Hyperlegible Next"')` was
  true. No font-swap or layout shift was measurable, so no fallback
  `size-adjust`/ascent/descent overrides were added and `font-display: swap` +
  the existing preload stay unchanged. (These load timings are a single local
  run and differ from the Phase 0 table; they are not used for a regression
  claim.)
- localStorage save cost at 1,000 tasks: serialized task JSON is 46,287 B;
  median `JSON.stringify` + `localStorage.setItem` over 10 in-page iterations
  was 0.2 ms (stringify 0.1 ms, setItem 0.1 ms; samples 0–0.3 ms). Intercepting
  `Storage.prototype.setItem` during real actions gave setItem 0.5 ms inside a
  1.5 ms first toggle, 0.2 ms inside a 2.5 ms add (measured at 999 tasks, since
  1,000 is the cap), and 0.1 ms inside a 1.4 ms delete. Save cost is a small
  fraction of each interaction, so no debounce/delay/async save was introduced
  (avoids data-loss risk).
- Import/export 1,000-task re-check after the Phase 1 parse refactor: export
  button click (payload build + Blob/download link) took 1.9 ms and produced a
  58,478 B JSON download; importing a 1,000-task export through the file input
  with confirmation took 72 ms wall from Playwright (includes protocol overhead,
  file read, confirm, parse, storage save, and full list render) and showed the
  expected `Imported 1000 tasks. Undo available.` status. Node benchmark from
  Phase 1 remains `parseImport` ~0.28 ms for 1,000 tasks; no import/export code
  change needed.
- No files changed in Phase 3 beyond changelog/plan documentation; no new
  dependency or asset-budget concern. Preview process and temporary scripts live
  under gitignored `test-results/` and will be removed after the Phase 4 audit.

## OPT-08 — Phase 4 final verification and closeout (2026-12-30)

- Final verification on the shipped code (no code changes after Phase 2; Phases
  3–4 changed documentation only): `npm test` passed **88/88** tests (3 files);
  `npm run test:bench -- --reporter=verbose` passed **3/3** benchmark groups
  (10.08 s) — mean ms: `filterTasks` all 0.0094, active 0.0074, all-match query
  0.0492, narrow query 0.0559; `matchesTask` ~0.0001; `getTaskStats` 0.0020;
  `setTaskDone` 0.0109; `updateTaskText` 0.0120; `parseImport` 0.2707;
  `parseTasks` 0.2819; `parseImport` (JSON string) 0.4349. Node benchmark
  numbers are noisy and stay informational, not CI gates. `npm run test:e2e`
  passed **62/62** at the default root and **62/62** with
  `BASE_PATH=/project-checklist/`.
- Final lab audit (fresh root preview, headless Playwright 1.66.1 / Chromium
  161, 1280×800, no throttling, 1,000 seeded tasks): DCL 150.7 ms / load
  157.2 ms, TTFB 15.9 ms, FCP = LCP 204 ms, CLS **0** with **0** layout shifts;
  WOFF2 font start 88.6 ms / responseEnd 96.5 ms (7.9 ms, 34,296 B transfer /
  33,996 B encoded), `document.fonts.status = loaded`; localStorage payload
  46,287 B, median stringify + setItem 0.1 ms (0.1 / 0.1 ms, samples 0–0.2);
  toggle 1.5 ms total / 0.4 ms setItem; add at 999 tasks 5.1 ms / 0.3 ms; delete
  1.4 ms / 0.2 ms; export click 2.3 ms (58,478 B download); 1,000-task import
  71 ms wall from Playwright. Single-run load timings vary from the Phase 3
  audit (DCL 117.5 ms, FCP/LCP 172 ms) and are diagnostic only; no regression
  claim relies on cross-run load timing.
- Before/after summary and uncertainty: the controlled same-harness Phase 2
  comparison (1,000 tasks, 5 fresh-context iterations, in-page
  `performance.now()` around event dispatch) improved filter Active 11.6 → 7.1
  ms, filter All 11.4 → 4.1 ms, all-match search 10.3 → 0.7 ms, clearing search
  10.3 → 0.8 ms, undo delete 15.0 → 2.7 ms, and clear 500 completed 9.8 → 4.0
  ms; narrow/no-match search, opening the editor, toggle, and delete were
  unchanged within noise. The Phase 0 table used a different harness, so only
  same-script comparisons support speedup claims. There is no CrUX field data
  for this private, low-traffic site: results are lab-only, and field
  verification remains pending if real-user traffic becomes available.
- Rejected/deferred hypotheses (not adopted because measurements showed no
  need): row virtualization (`content-visibility: auto` already covers
  offscreen work), search debounce, Map-based task indexing, save
  debouncing/deferral (data-loss risk), fallback font metric overrides (0 CLS),
  and code splitting/CSS inlining (tiny assets, CSP constraints). No visual,
  behavior, copy, focus, accessibility, storage, or security regression was
  observed in the E2E or visual QA evidence.
- Final asset sizes (raw / gzip bytes): root total excluding WOFF2
  **32,110 / 10,339**; JS 16,126 / 5,487; CSS 9,792 / 2,776; HTML 5,723 /
  1,757; 404 443 / 273; robots 26 / 46; font 33,996 WOFF2. Subpath
  (`BASE_PATH=/project-checklist/`) total excluding WOFF2 **32,200 / 10,364**;
  JS 16,126 / 5,487; CSS 9,810 / 2,787; HTML 5,777 / 1,764; 404 461 / 280; robots
  26 / 46; font 33,996 WOFF2. All within the OPT-08 budgets (JS gzip ≤6 KB, CSS
  gzip ≤3 KB, HTML gzip ≤1.9 KB, font ≤36 KB, total raw ≤70 KB).
- Cleanup: temporary audit scripts, JSON results, import payload, preview logs,
  and screenshots under gitignored `test-results/` were removed (only
  Playwright's `.last-run.json` remains); no preview process is left running on
  port 4174. Dependency check remains clean (only expected optional platform
  packages unmet, `npm outdated` empty, `npm audit` 0); no dependencies were
  added. OPT-08 Phases 0–4 are complete; `plan.md`, `todo.md`, `README.md`, and
  `AGENTS.md` are in sync with the final results.

## OPT-09 — UI/accessibility + JS performance pass (2026-12-30)

Scope: forced-colors accessibility hardening, persistent error handling, URL/filter normalization, monotonic undo timer, preview hardening, and pure helper performance refinements.

Changes:
- Forced-colors selected filter: added `.task-filters__btn[aria-pressed="true"]::after` inset 2px `Highlight` ring with explicit `2px solid Highlight` focus-visible outline at `outline-offset: 2px` (keeps selected indicator and keyboard focus outline distinct).
- Export no longer overwrites persistent storage/load/import error status (`handleExport` checks `statusEl.dataset.tone !== "error"` before showing success).
- Invalid `?filter=` values normalized to `"all"` on load; `handleFilterPopstate` avoids redundant `replaceState` by comparing raw query param to normalized filter.
- Undo timer uses monotonic `performance.now()` (not `Date.now()`), pauses on `.status-row` hover/focus, resumes with remaining time on leave/blur; `clearPendingUndo` moves focus to `#task-input` if focus was inside `.status-row`.
- `resolveExistingFile` verifies realpath containment (`realpathSync(distDir)` and `realpathSync(candidate)` before `statSync`) to reject symlinks escaping `dist` (preview-only).
- `updateTaskText`/`setTaskDone` use single `findIndex` + `slice` copy, preserving nonmatching task object refs and returning `null` for invalid/unknown input.
- `handleToggle`/`handleEditSubmit` use single `findIndex` instead of double lookups.
- `findRow` uses a connected `rowCache.get(id)` row fast path with a `querySelectorAll` fallback.
- `renderTasks` rebuilds the id-prune `Set` only when the `tasks` array reference changes (`prunedTasks` tracking).
- `getCurrentStats` caches `getTaskStats(tasks)` by tasks reference for `updateEmptyState`/`handleClearCompleted`.
- Removed dead legacy status checks.

Tests added:
- E2E (4 new tests): forced-colors selected filter `::after` inset ring and distinct focus-visible outline (`e2e/styles.spec.js`); export preserves persistent storage-error status/tone (`e2e/regressions.spec.js`); row DOM nodes reused across filter/search rerenders (`e2e/regressions.spec.js`); invalid `?filter=` URL normalizes to All while preserving other params (`e2e/filter.spec.js`, with existing popstate tests covering the URL-sync guard).
- Unit (3 new tests): `updateTaskText`/`setTaskDone` preserve nonmatching task object references (`tests/tasks.test.js`); `resolveExistingFile` rejects symlinks escaping `dist` via realpath containment (`tests/preview-hardening.test.js`).

Latest verbose benchmark table (Node 26, `npm run test:bench -- --reporter=verbose`, mean ms/op, 1,000 tasks, 20,000 iterations):

| Benchmark | OPT-09 |
| --- | --- |
| `matchesTask` single row | 0.0001 |
| `filterTasks` active, no query | 0.0072 |
| `filterTasks` all, no query | 0.0085 |
| `filterTasks` all-match query (`"task"`) | 0.0536 |
| `filterTasks` narrow query (`"  TASK 999 "`) | 0.0600 |
| `getTaskStats` | 0.0022 |
| `setTaskDone` | 0.0037 |
| `updateTaskText` | 0.0038 |
| `parseTasks` | 0.2842 |
| `parseImport` | 0.2710 |
| `parseImport` including `JSON.parse` | 0.4371 |

Baseline comparison (same-machine before pass): `setTaskDone` 0.0103 → 0.0037 ms, `updateTaskText` 0.0123 → 0.0038 ms. Note: Node microbenchmarks have JIT/warmup variability (±6–7% RME observed); the 20,000-iteration 1,000-task microbench dropped from ~215 ms to ~75 ms for the findIndex+slice pattern, confirming the structural improvement.

Verification: `npm test` passes **91/91** unit tests (3 files); `npm run test:e2e` passes **66/66** tests (13 specs) at the default root and with `BASE_PATH=/project-checklist/`; `npm run build` succeeds; `npm audit` reports 0 vulnerabilities. `plan.md`, `todo.md`, `README.md`, and `AGENTS.md` are in sync.
