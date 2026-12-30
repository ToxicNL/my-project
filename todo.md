# Prioritized todo list (from plan.md)

## Scope

All 15 executable actions below are implemented and verified (see `plan.md` Status and the commit history). The three original **Possible next steps (not scheduled)** are now complete: edit in place, filters + remaining count, and clear completed. Accounts/cloud/backend stay excluded. The GitHub Pages deployment is live and verified at <https://toxicnl.github.io/my-project/> using the default project URL (GitHub Actions source; no custom domain).

**Urgency scale:** 1–10, relative to this optional backlog (10 = most urgent). Each change includes its unit tests (`npm test`) and a browser check (which can use `npm run test:e2e`) as part of done. No new npm dependencies.

## Todo list (highest urgency first)

| ID | Score | Area | Individual change | Files |
| --- | --- | --- | --- | --- |
| EDIT-01 | 8/10 | Edit in place | Add `updateTaskText(tasks, id, rawText)` pure helper: trim, reject empty text or unknown id, cap at 200 chars (surrogate-safe), preserve `id`/`done`, immutable; unit tests. | `src/tasks.js`, `tests/tasks.test.js` |
| EDIT-02 | 8/10 | Edit in place | Add a per-row **Edit** button (`aria-label='Edit "<task>"'`) and an inline editor with Save/Cancel; wire via list event delegation; focus the edit input on open. | `src/main.js`, `src/style.css` |
| EDIT-03 | 8/10 | Edit in place | Keyboard and error behavior: Enter saves, Escape cancels; blank text shows an error status and `aria-invalid` and stays in edit mode; restore focus to Edit; prevent accidental toggle/delete while editing. | `src/main.js` |
| EDIT-04 | 7/10 | Edit in place | Persist edits through `saveTasks()`, update the row text in place, show `"Task updated."` only when saving succeeded, and keep storage-failure errors visible; verify reload. | `src/main.js` |
| COUNT-01 | 7/10 | Remaining count | Show a visible remaining-task count (`N task(s) left`) based on all incomplete tasks regardless of active filter; update after add/toggle/delete/edit/import/clear/storage sync. | `index.html`, `src/main.js` |
| CLEAR-01 | 7/10 | Clear completed | Confirm bulk removal with the count, then save/render and announce `"Cleared N completed task(s)."`; storage failure wins; move focus to `#task-input`; update count/filter/disabled state. | `src/main.js` |
| COUNT-02 | 6/10 | Remaining count | Add pure `countRemaining(tasks)` (or `getTaskCounts`) with tests for 0, 1, many, and mixed done states. | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-01 | 6/10 | Filters | Render only tasks matching the active filter while keeping the full `tasks` array in memory and storage; show distinct empty states for no active/no completed tasks; keep the add form visible. | `src/main.js` |
| FILTER-02 | 6/10 | Filters | Integrate filter state with add/toggle/delete/edit/import/clear/storage sync; default to All on reload; move focus when toggling or clearing removes the focused row from the current view. | `src/main.js` |
| CLEAR-02 | 6/10 | Clear completed | Add pure `removeCompleted(tasks)` helper with tests (immutable, keeps incomplete tasks, handles none/all). | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-03 | 5/10 | Filters | Add pure `filterTasks(tasks, filter)` for `all`, `active`, and `done` with tests. | `src/tasks.js`, `tests/tasks.test.js` |
| FILTER-04 | 5/10 | Filters | Add accessible All/Active/Done controls with selected state (`aria-pressed` or a radio group) and keyboard operation. | `index.html`, `src/main.js` |
| CLEAR-03 | 5/10 | Clear completed | Add a Clear completed button to footer actions; disable it when there are no completed tasks; avoid focus loss when it becomes disabled; use a count-aware label. | `index.html`, `src/main.js` |
| UI-01 | 5/10 | All new UI | Style the inline editor, filters, count, and disabled clear button with existing contrast tokens, focus-visible, 44/48 px targets, and reduced-motion support. | `src/style.css` |
| DOC-01 | 2/10 | Docs | Update `plan.md` status/scope, `README.md`, and `AGENTS.md` conventions once the features land. | `plan.md`, `README.md`, `AGENTS.md` |

## Blocked / not executable yet

This item is on `plan.md` but cannot be completed without something outside the codebase:

- **Manual screen-reader and real-device checks** — needs a human with assistive technology/hardware.

Completed externally (2026-12-30):

- **Production origin/domain** — uses the default GitHub Pages project URL <https://toxicnl.github.io/my-project/>; no custom domain configured.
- **GitHub Pages deployment and live verification** — repository Pages source set to GitHub Actions; the "Deploy to GitHub Pages" workflow ran successfully (`52694497112`) and the live URL passed HTTP and browser verification (see `plan.md` Status).

Intentionally skipped because the site is private (`noindex` + `Disallow: /`) on GitHub Pages: canonical link, `public/sitemap.xml`, and the `robots.txt` `Sitemap:` line. Full response-header parity (CSP header, `nosniff`, `X-Frame-Options`, HSTS, custom caching) is unavailable on GitHub Pages without a fronting proxy/CDN and is out of scope.

## Suggested order

1. Edit in place: `EDIT-01` → `EDIT-02` → `EDIT-03` → `EDIT-04` (highest user value).
2. Remaining-task count: `COUNT-02` → `COUNT-01` (small, visible win).
3. Clear completed: `CLEAR-02` → `CLEAR-03` → `CLEAR-01` (needs safe bulk-delete confirmation).
4. Filters: `FILTER-03` → `FILTER-04` → `FILTER-01` → `FILTER-02` (largest state-management change; build after edit/count/clear so they integrate once).
5. Finish each feature with `UI-01` styling and update docs with `DOC-01`.
