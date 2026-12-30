# Todo list and current status

## Current state

All 20 in-app backlog items are implemented and verified. The three original
**Possible next steps** (edit in place, filters + remaining count, clear
completed) are complete, along with search, progress, one-level undo, the
OPT-06 optimization/audit, the OPT-07 Field Ledger redesign, the OPT-08
optimization (shared parsing/search predicates, Vitest benchmarks, keyed row
reuse, and Phase 0–4 measurements), and the OPT-09 optimization/accessibility
pass (forced-colors selected filter inset Highlight ring + distinct
focus-visible outline, export preserves persistent error tone/message, invalid
`?filter=` URL normalized preserving other params, undo timer uses
`performance.now()`, preview `resolveExistingFile` realpath containment, JS
perf: `updateTaskText`/`setTaskDone` findIndex+slice, `getCurrentStats` cache,
rowCache prune Set, `findRow` fast path, removed dead checks), Web Interface
Guidelines fixes, focus/IME/URL updates, and CI/header hardening (see
[changelog.md](changelog.md)). Accounts, cloud sync, and a backend remain out of
scope.

The site is live at <https://toxicnl.github.io/my-project/> using the default
GitHub Pages project URL (no custom domain configured) with Pages source set to
**GitHub Actions**. Verification on 2026-12-30 passed 91/91 unit tests, 3/3
benchmark groups (`npm run test:bench`), and 66/66 Playwright tests (13 specs) at
root and `/project-checklist/`. The live deployment remains the earlier verified
build (48/48 live browser checks and HTTP checks on 2026-12-30) until the next
push to `main`; the new local changes are verified by the test suite and deploy
through the verify-gated workflow.

**Only manual screen-reader and real-device checks remain pending.**

## Completed in-app backlog (20/20)

The scores below are retained from the original prioritization; every item is
done.

| ID | Score | Area | Change | Files |
| --- | --- | --- | --- | --- |
| EDIT-01 | 8/10 | Edit in place | Add `updateTaskText(tasks, id, rawText)` pure helper: trim, reject empty text or unknown id, cap at 200 chars (surrogate-safe), preserve `id`/`done`, immutable; unit tests. | `src/tasks.js`, `tests/tasks.test.js` |
| EDIT-02 | 8/10 | Edit in place | Add a per-row **Edit** button (`aria-label='Edit "<task>"'`) and an inline editor with Save/Cancel; wire via list event delegation; focus the edit input on open. | `src/main.js`, `src/style.css` |
| EDIT-03 | 8/10 | Edit in place | Keyboard and error behavior: Enter saves, Escape cancels (unless IME composing); blank text shows an inline `.task__editor-error` and `aria-invalid` and stays in edit mode; restore focus to Edit; prevent accidental toggle/delete while editing. | `src/main.js` |
| EDIT-04 | 7/10 | Edit in place | Persist edits through `saveTasks()`, update the row text in place, show `"Task updated."` only when saving succeeded, and keep storage-failure errors visible; verify reload. | `src/main.js` |
| COUNT-01 | 7/10 | Remaining count | Show a visible remaining-task count (`N task(s) left`) based on all incomplete tasks regardless of active filter; update after add/toggle/delete/edit/import/clear/storage sync. | `index.html`, `src/main.js` |
| CLEAR-01 | 7/10 | Clear completed | Confirm bulk removal with the count (`Clear N completed task(s)?`), then save/render, offer Undo, and announce `"Cleared N completed task(s). Undo available."`; storage failure wins; move focus to `#task-input`; update count/progress/filter/disabled state. | `src/main.js` |
| COUNT-02 | 6/10 | Remaining count | Add pure `countRemaining(tasks)` (or `getTaskCounts`) with tests for 0, 1, many, and mixed done states. | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-01 | 6/10 | Filters | Render only tasks matching the active filter while keeping the full `tasks` array in memory and storage; show distinct empty states for no active/no completed tasks; keep the add form visible. | `src/main.js` |
| FILTER-02 | 6/10 | Filters | Integrate filter state with add/toggle/delete/edit/import/clear/storage sync; sync `?filter=active\|done` with `replaceState`/`popstate` so reload restores the filter; move focus via `focusAdjacentRow` when toggling/clearing removes the focused row from the current view. | `src/main.js` |
| CLEAR-02 | 6/10 | Clear completed | Add pure `removeCompleted(tasks)` helper with tests (immutable, keeps incomplete tasks, handles none/all). | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-03 | 5/10 | Filters | Add pure `filterTasks(tasks, filter)` for `all`, `active`, and `done` with tests. | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-04 | 5/10 | Filters | Add accessible All/Active/Done controls with selected state (`aria-pressed` or a radio group) and keyboard operation. | `index.html`, `src/main.js` |
| CLEAR-03 | 5/10 | Clear completed | Add a **Clear Completed** button to footer actions; disable it when there are no completed tasks; avoid focus loss when it becomes disabled; use a count-aware label. | `index.html`, `src/main.js` |
| UI-01 | 5/10 | All new UI | Style the inline editor, filters, count, and disabled clear button with existing contrast tokens, focus-visible, 44/48 px targets, and reduced-motion support; later refined in OPT-07 Field Ledger design. | `src/style.css` |
| DOC-01 | 2/10 | Docs | Update `plan.md` status/scope, `README.md`, and `AGENTS.md` conventions once the features land. | `plan.md`, `README.md`, `AGENTS.md` |
| SEARCH-01 | 8/10 | Search | Add pure `matchesTask(task, filter, query)` and query-aware `filterTasks`; labelled search input, Clear button, Escape clear (IME-safe), `No tasks match your search.` empty state, and add/toggle/edit integration; OPT-07 removed the `/` shortcut for WCAG 2.1.4 and synced filter state to the URL. | `index.html`, `src/tasks.js`, `src/main.js`, `src/style.css`, `tests/tasks.test.js`, `e2e/search-progress-undo.spec.js`, `e2e/regressions.spec.js` |
| PROGRESS-01 | 6/10 | Progress | Add single-pass `getTaskStats` and a native `<progress>` bar with `X of Y done` label, hidden when empty and based on full-list counts independent of filter/search. | `index.html`, `src/tasks.js`, `src/main.js`, `src/style.css`, `tests/tasks.test.js`, `e2e/search-progress-undo.spec.js` |
| UNDO-01 | 8/10 | Undo | Add one-level in-memory Undo for delete, clear completed, and import replace with an 8 s status/button timeout that pauses on status-row hover/focus, contextual aria-labels, focus fallback when cleared, storage-failure handling, and clearing on other actions/sync; drop "can't be undone" confirm copy. | `index.html`, `src/main.js`, `src/style.css`, `e2e/search-progress-undo.spec.js`, `e2e/regressions.spec.js` |
| OPT-06 | 5/10 | Optimization | Use `setTaskDone`/`matchesTask` in toggle, filter once in `renderTasks`, derive empty state from rendered rows with one stats pass, and merge duplicate 440px media blocks; record 1,000-task audit in changelog. | `src/tasks.js`, `src/main.js`, `src/style.css`, `changelog.md` |
| OPT-07 | 6/10 | Audit/Design | Field Ledger redesign (pine rail + paper work column, self-hosted Atkinson Hyperlegible Next + OFL, custom checkbox, highlight filters, `content-visibility` rows), inline field errors + `novalidate`, `focusAdjacentRow` editor-skipping focus, IME guards, undo pause/focus fallback, filter URL sync, remove `/` shortcut, actionable copy/`1 MiB`, `:focus-visible`, theme-color/touch/overscroll/text-wrap/tabular nums, preview Permissions-Policy/COOP/CORP, verify-gated SHA-pinned workflow/Node engines, new regression/header tests and docs sync; record OPT-07 measurements. | `index.html`, `src/main.js`, `src/style.css`, `src/assets/fonts/`, `preview-hardening.js`, `.github/workflows/deploy.yml`, `package.json`, `e2e/`, `tests/`, docs |
| OPT-08 | 5/10 | Optimization | Shared parsing/search predicates, Vitest benchmarks (`npm run test:bench`), keyed row reuse (`rowCache`), Phase 0–4 measurements recorded in `changelog.md`. | `src/tasks.js`, `src/main.js`, `tests/tasks.bench.js`, `vite.config.js`, `changelog.md` |
| OPT-09 | 5/10 | Opt/Accessibility | Forced-colors selected filter inset Highlight ring + distinct focus-visible outline; export preserves persistent error tone/message; invalid `?filter=` URL normalized preserving other params; undo timer uses `performance.now()`; preview `resolveExistingFile` realpath containment; JS perf: `updateTaskText`/`setTaskDone` findIndex+slice, `getCurrentStats` cache, rowCache prune Set, `findRow` fast path, removed dead checks; new tests: row DOM reuse, export storage error, invalid filter URL, forced-colors pseudo/focus, symlink containment. | `src/tasks.js`, `src/main.js`, `src/style.css`, `preview-hardening.js`, `tests/tasks.test.js`, `tests/preview-hardening.test.js`, `e2e/styles.spec.js`, `e2e/regressions.spec.js`, `e2e/filter.spec.js` |

The original implementation order (edit → count → clear → filter → styles/docs)
was completed, followed by search → progress → undo → OPT-06 → OPT-07; see the
commit history for the sequence.

## Completed externally (2026-12-30)

- **Production origin/domain:** default GitHub Pages project URL
  <https://toxicnl.github.io/my-project/>; no custom domain configured.
- **GitHub Pages deployment:** repository **Settings → Pages → Source** set to
  **GitHub Actions**. The `Deploy to GitHub Pages` workflow succeeded on manual
  run `52694497112` (`d4218c0`) and push run `52694917320` (`909228f`).
- **Live verification:** HTTP checks confirmed the trailing-slash redirect,
  page and hashed assets under `/my-project/`, static base-aware 404 page, and
  private `robots.txt`; 48/48 live browser checks passed with zero console/page/
  request/CSP errors during app use (see `plan.md` Deployment).

## Remaining — manual verification (blocked)

Needs a human with assistive technology and real devices/hardware:

- **Windows desktop:** NVDA with current Chrome and Firefox (also test
  keyboard-only navigation without a screen reader).
- **Real iPhone:** Safari with VoiceOver.
- **Real Android device:** Chrome with TalkBack.
- **Optional:** high-contrast/forced-colors mode, reduced motion, and browser
  zoom at 200%.

Checklist to exercise on each combination:

- First Tab reaches the task input; form label and **Add Task** are announced.
- Adding a task announces `Task added.` and updates `N task(s) left`; blank
  submission announces the inline `#task-error` message (`aria-describedby`)
  and marks the input invalid.
- Inline **Edit** opens with the task text announced; Enter saves, Escape
  cancels (unless an IME is composing), blank edit announces the inline
  `.task__editor-error` and stays open; focus returns to Edit.
- The **Search tasks** field is labelled; there is no `/` shortcut, Escape
  clears a non-empty query, **Clear** is announced and hidden when empty;
  results combine with filters and a non-match announces `No tasks match your
  search.`.
- All/Active/Done announce selected state (`aria-pressed`); the selected filter
  survives reload via `?filter=...`; each empty view has its distinct
  empty-state text.
- Progress is hidden with no tasks and otherwise reflects full-list
  `X of Y done` counts regardless of filter/search; it is not announced as a
  live region.
- Deleting a task announces `Task deleted. Undo available.` and moves focus
  predictably (skipping an open editor); toggling a task off the active
  filter/search moves focus to the next/previous visible checkbox or the input.
- **Clear Completed** announces its count, confirmation, and
  `Cleared N completed task(s). Undo available.`; focus moves to the input and
  the button becomes disabled.
- Undo is announced with a contextual button name, restores delete/clear/import
  results, pauses its 8-second timeout while hovered/focused, clears and returns
  focus to the input if it disappears while focused, survives filter/search
  changes, and is discarded by other actions or storage sync.
- Status messages, inline errors, and task text remain readable at 320px/mobile
  width; no horizontal scrolling with long 200-character tasks; the Field Ledger
  rail stacks above the work column and contrast/focus rings remain clear.
- Export downloads the expected JSON file; import announces replacement
  (`Imported N task(s). Undo available.`) and updates the list after
  confirmation; import errors explain what to fix and the size limit uses
  `1 MiB`.

For each run, record OS/browser versions, assistive-technology name/version,
pass/fail, and notes. Mark this item complete in `plan.md` and `todo.md` once
the checks are done.

## Intentionally skipped

Because the site is private (`noindex` + `Disallow: /`) on GitHub Pages, the
canonical link, `public/sitemap.xml`, and the `robots.txt` `Sitemap:` line are
intentionally omitted. A SPA catch-all rewrite and host config files
(`_headers`/`_redirects`) are not used.

Full response-header parity is unavailable on GitHub Pages without a fronting
proxy/CDN and is out of scope. GitHub Pages sends HSTS automatically
(`Strict-Transport-Security: max-age=31556952`), but not the preview CSP response
header, `X-Content-Type-Options` (`nosniff`), `X-Frame-Options`,
`Permissions-Policy`, COOP/CORP, or custom immutable caching; assets use
`Cache-Control: max-age=600`. On a project subpath, `robots.txt` is not at the
origin root and may be ignored by crawlers; the `noindex` meta remains effective.
