# Project Checklist

Project Checklist is a small single-page web app for keeping a checklist of project tasks. It runs entirely in your browser: there is no account, server, or backend. Tasks and their checked state are saved automatically in `localStorage` under the key `project-checklist:v1`, so the list survives closing and reopening the page.

## What it does

- **Add tasks** by typing in the input and pressing Enter or clicking **Add Task**. Task text is trimmed and capped at 200 characters. Blank submissions and tasks beyond the 1,000-task limit are rejected with an inline, announced error linked to the input via `aria-describedby`.
- **Edit tasks in place** with the per-row **Edit** button. The inline editor supports **Save** and **Cancel**, Enter to save, and Escape to cancel; blank edits are rejected with an inline, announced error and stay in edit mode. Edits persist across reloads, and storage failures are shown without being overwritten.
- **Check off or delete tasks** with the checkbox and **Delete** button. Delete moves focus to the next/previous visible task control (skipping an open editor), or back to the input.
- **Search tasks** as you type with the labelled search field. Matching is case-insensitive after trimming whitespace and combines with All / Active / Done. Escape clears a non-empty query, or use the **Clear** button. Search only changes the visible rows; the full list stays in memory and storage.
- **Filter tasks** with All / Active / Done controls. The active filter is reflected in the URL (`?filter=active` or `?filter=done`) and restored on reload; invalid `?filter=` values normalize to All and the bad param is removed while preserving other params/hash. Search stays in memory and resets on reload. Filtering and searching only change the visible rows; the full list stays in memory and in storage. Empty views have distinct messages, including `No tasks match your search.` when a query matches nothing. The add form stays visible in every view.
- **See a remaining count and progress** (`N task(s) left`, plus a progress bar with `X of Y done`). Both use full-list counts regardless of the active filter/search; progress is hidden when there are no tasks.
- **Undo destructive actions** with the Undo button shown beside the status message for 8 seconds after a successful delete, clear completed, or import replace. The timer uses `performance.now()` (monotonic), pauses while the status row is hovered or focused, and focus returns to the input if Undo disappears while focused. One level is kept in memory only; other actions, storage sync, reload, or closing the tab discard it.
- **Clear completed tasks** with the count-aware **Clear Completed** button. Removal asks for confirmation, preserves active tasks, announces how many were cleared, and focuses the task input.
- **Auto-save** the list in the current browser. Other open tabs stay in sync through the browser's `storage` event.
- **Export** the list to a JSON file named `project-checklist-YYYY-MM-DD.json`. The success status `Exported N task(s).` is shown only when no persistent storage/load/import error is present, so export never overwrites an existing error.
- **Import** a previously exported JSON file. A valid import replaces the current list after a confirmation prompt and offers Undo. Files that are invalid JSON, use an unsupported version, contain too many tasks (more than 1,000), or are oversized (over 1&nbsp;MiB) are rejected with an error that explains what to fix and leave the current list unchanged.
- **Protect unreadable data**: if saved data in `localStorage` cannot be parsed, the app backs up the raw value to `project-checklist:v1:backup` and shows an error instead of silently discarding it. A backup is written only when none exists; an existing backup is preserved (first backup wins).

## Install and run

Requires [Node.js](https://nodejs.org/) `^22.12.0 || >=24.0.0` (matching Vite/Vitest support; the deployment workflow uses Node 24) with npm.

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually <http://localhost:5173>.

## How to use it

1. Type a task in the field at the top and press Enter (or click **Add Task**).
2. Click **Edit** on a task to change its text inline. Press Enter or click **Save** to apply; press Escape or click **Cancel** to discard. Blank edits are rejected.
3. Tick a task's checkbox to mark it done; click **Delete** to remove it. When a task leaves the current filter or matches no search, its row disappears and focus moves to the next/previous visible control or the task input.
4. Use the **Search tasks** field to narrow visible tasks by text, and **All**, **Active**, and **Done** to filter them. The selected filter is kept in the URL and restored on reload; search is not. Press Escape to clear a non-empty query, or click **Clear**. The remaining count and progress bar always reflect the full list.
5. Click **Clear Completed** to remove done tasks after confirmation. The button is disabled when there are no completed tasks.
6. After a successful delete, clear completed, or import replace, click **Undo** within 8 seconds to restore the previous list. The countdown pauses while you hover or focus the status row. Undo is one level deep and not saved across reloads.
7. Reload or reopen the page in the same browser to find your tasks still there.
8. Click **Export** to download the current list as JSON.
9. Click **Import**, choose an exported JSON file, and confirm to replace the current list. Import also accepts a plain array of `{ text, done }` objects. Imported task text is trimmed and capped at 200 characters, and `done` counts only when it is the boolean `true`.

### Stored data

- Saved list: JSON array of `{ id, text, done }` under `project-checklist:v1`.
- Export file: `{ version: 1, exportedAt, tasks: [{ text, done }] }`.
- Backup of unreadable data: raw value under `project-checklist:v1:backup`, written only when no backup exists.

## Run tests

The pure task rules and preview helpers are covered by Vitest unit tests in `tests/`.

```bash
npm test
```

To run tests in watch mode while developing:

```bash
npm run test:watch
```

Optional micro-benchmarks for the pure task helpers (1,000-task fixtures) live in
`tests/tasks.bench.js` and run separately from the unit suite:

```bash
npm run test:bench -- --reporter=verbose
```

Browser flows are covered by Playwright tests in `e2e/` using Chromium. Install the browser once per machine:

```bash
npx playwright install chromium
```

Then run the suite; it builds a fresh `dist/` and serves it on port 4174. The current suite has 91 unit tests and 66 Chromium E2E tests across 13 specs (run at the default root and with the subpath setting below):

```bash
npm run test:e2e
```

To run the same browser tests against a subpath build, set `BASE_PATH` (for example `/project-checklist/`):

```bash
BASE_PATH=/project-checklist/ npm run test:e2e
```

In PowerShell, set it first: `$env:BASE_PATH = '/project-checklist/'`.

## Build and preview

Create a production build in `dist/` (generated; do not edit by hand):

```bash
npm run build
```

Serve the built `dist/` locally:

```bash
npm run preview
```

`BASE_PATH` defaults to `/` (root hosting). Set it when building for a subpath, such as a GitHub Pages project site: `BASE_PATH=/project-checklist/ npm run build`.

`npm run preview` applies the preview hardening rules: real 404 responses, security headers (including CSP with same-origin scripts/styles/fonts only, plus `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and COOP/CORP), immutable caching for `/assets/*`, and `no-cache` for HTML. `npm run dev` does not apply these rules. `vite preview` is not a production server, and GitHub Pages cannot set custom response headers; see [Deploy to GitHub Pages](#deploy-to-github-pages). Performance measurements are recorded in [changelog.md](changelog.md) (OPT-02..09).

## Deploy to GitHub Pages

The site is live at <https://toxicnl.github.io/my-project/> using the default GitHub Pages project URL (no custom domain is configured) under the `/my-project/` base path. Repository **Settings → Pages → Source** is **GitHub Actions**. Live HTTP checks and 48/48 browser checks passed on 2026-12-30 (workflow runs `52694497112` and `52694917320`); the live deployment reflects the earlier verified build until the next push to `main`, while the latest local Field Ledger design, accessibility fixes, and search/progress/undo changes are verified by the test suite. Manual screen-reader and real-device checks are still pending and tracked in `todo.md`.

It is configured for private indexing (`<meta name="robots" content="noindex" />` and `robots.txt` with `Disallow: /`), with no canonical link or sitemap. On a project subpath, `robots.txt` is not at the origin root and crawlers may ignore it; the `noindex` meta tag remains effective. `noindex` and `Disallow` discourage search engines but do not restrict access; a Pages site is still reachable by URL.

`.github/workflows/deploy.yml` runs a `verify` job on pushes to `main`, pull requests, and manual workflow dispatch (unit tests, Playwright Chromium, and E2E at root and `/project-checklist/`), then deploys `dist/` to GitHub Pages only from non-PR runs. Actions are pinned to full commit SHAs with 15-minute job timeouts, and Node 24 is used:

1. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
2. Push to `main` or run the workflow manually from **Actions → Deploy to GitHub Pages → Run workflow**.
3. `actions/configure-pages` supplies the Pages base path as `BASE_PATH` (root for a user/org site, or `/repository/` for a project site); the build emits base-aware asset URLs and a base-aware 404 home link.

GitHub Pages limitations:

- GitHub Pages cannot attach configurable custom response headers. The deployed page carries the build-injected CSP meta (which omits `frame-ancestors`), `theme-color`, the static referrer-policy meta, and the self-hosted font preload. GitHub Pages sends HSTS automatically (`Strict-Transport-Security: max-age=31556952`), but not the preview CSP response header, `X-Content-Type-Options` (`nosniff`), `X-Frame-Options`, `Permissions-Policy`, COOP/CORP, or custom immutable caching rules; assets use `Cache-Control: max-age=600`. Full header parity requires a fronting proxy/CDN and is out of scope for this static Pages deployment.
- There is no SPA catch-all rewrite; unknown paths use the static `404.html` page.
- Private indexing is a search-engine preference, not access control.

## Out of scope

The following are deliberately not implemented:

- Accounts, cloud sync, or a backend

There is also no lint or typecheck command configured.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Field Ledger page shell, element IDs, search/filter/progress/undo controls, inline error regions, font preload, and static meta tags |
| `src/main.js` | DOM wiring, rendering, editing, search, filters, URL sync, counts, progress, undo, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, update/filter/search/stats/set-done/count/remove helpers, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks with injected storage |
| `src/style.css` | Field Ledger stylesheet with custom font, contrast tokens, two-column rail/work layout, custom checkbox, search/progress/editor/filter/count/undo styles, touch/overscroll, and reduced-motion support |
| `src/assets/fonts/` | Self-hosted Atkinson Hyperlegible Next latin WOFF2 and OFL license |
| `tests/tasks.test.js` | Unit tests for task rules, helpers, and import validation |
| `tests/tasks.bench.js` | Optional Vitest/Tinybench micro-benchmarks for task helpers on 1,000 tasks |
| `tests/storage.test.js` | Unit tests for storage load/save/backup |
| `tests/preview-hardening.test.js` | Unit tests for base paths, CSP/header/preview helpers, and private indexing files |
| `e2e/` | 13 Playwright specs for keyboard, editing, counts, clearing, filters, search/progress/undo, regressions, persistence, import/export, preview hardening, styles, responsive UX, and deployment files |
| `playwright.config.js` | Chromium E2E config; builds and previews on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Copied to the build root; private indexing (`Disallow: /`) |
| `public/404.html` | Static not-found page copied to the build root; base-aware home link |
| `preview-hardening.js` | Shared base/CSP/security-header/preview helpers and preview hardening plugin |
| `vite.config.js` | Sets `base` from `BASE_PATH`, registers preview hardening, scopes Vitest |
| `.github/workflows/deploy.yml` | GitHub Pages verify-then-deploy workflow with pinned actions and Node 24 |
| `package.json` | Scripts, dev dependencies (Playwright, Vite, Vitest), and Node engines |
| `changelog.md` | Optimization baseline and OPT-02..09 results |
