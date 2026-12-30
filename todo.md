# Todo list and current status

## Current state

All 15 in-app backlog items are implemented and verified. The three original
**Possible next steps** (edit in place, filters + remaining count, clear
completed) are complete, and optimization is finished (see
[changelog.md](changelog.md)). Accounts, cloud sync, and a backend remain out of
scope.

The site is live at <https://toxicnl.github.io/my-project/> using the default
GitHub Pages project URL (no custom domain configured) with Pages source set to
**GitHub Actions**. Verification on 2026-12-30 passed 75/75 unit tests, 39/39
Playwright tests at root and `/project-checklist/`, HTTP checks, and 48/48 live
browser checks.

**Only manual screen-reader and real-device checks remain pending.**

## Completed in-app backlog (15/15)

The scores below are retained from the original prioritization; every item is
done.

| ID | Score | Area | Change | Files |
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

The original implementation order (edit → count → clear → filter → styles/docs)
was completed; see the commit history for the sequence.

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

- First Tab reaches the task input; form label and **Add task** are announced.
- Adding a task announces `Task added.` and updates `N task(s) left`; blank
  submission announces the error and marks the input invalid.
- Inline **Edit** opens with the task text announced; Enter saves, Escape
  cancels, blank edit announces an error and stays open; focus returns to Edit.
- All/Active/Done announce selected state (`aria-pressed`); each empty view has
  its distinct empty-state text.
- Deleting a task announces `Task deleted.` and moves focus predictably; toggling
  a task off the active filter moves focus to the next/previous checkbox or the
  input.
- **Clear completed** announces its count, confirmation, and
  `Cleared N completed task(s).`; focus moves to the input and the button
  becomes disabled.
- Status messages, errors, and task text remain readable at 320px/mobile width;
  no horizontal scrolling with long 200-character tasks.
- Export downloads the expected JSON file; import announces replacement and
  updates the list after confirmation.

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
header, `X-Content-Type-Options` (`nosniff`), `X-Frame-Options`, or custom
immutable caching; assets use `Cache-Control: max-age=600`.
