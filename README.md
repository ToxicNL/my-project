# Project Checklist

Project Checklist is a small single-page web app for keeping a checklist of project tasks. It runs entirely in your browser: there is no account, server, or backend. Tasks and their checked state are saved automatically in `localStorage` under the key `project-checklist:v1`, so the list survives closing and reopening the page.

## What it does

- **Add tasks** by typing in the input and pressing Enter or clicking **Add task**. Task text is trimmed and capped at 200 characters. Blank submissions and tasks beyond the 1,000-task limit are rejected with an announced inline error.
- **Check off tasks** with the checkbox, or **delete** them. Delete moves focus to the next/previous task or back to the input.
- **Auto-save** the list in the current browser. Other open tabs stay in sync through the browser's `storage` event.
- **Export** the list to a JSON file named `project-checklist-YYYY-MM-DD.json`.
- **Import** a previously exported JSON file. A valid import replaces the current list after a confirmation prompt. Files that are invalid JSON, use an unsupported version, contain too many tasks (more than 1,000), or are oversized (over 1 MiB) are rejected with an inline error and leave the current list unchanged.
- **Protect unreadable data**: if saved data in `localStorage` cannot be parsed, the app backs up the raw value to `project-checklist:v1:backup` and shows an error instead of silently discarding it. A backup is written only when none exists; an existing backup is preserved (first backup wins).

## Install and run

Requires [Node.js](https://nodejs.org/) (with npm).

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually <http://localhost:5173>.

## How to use it

1. Type a task in the field at the top and press Enter (or click **Add task**).
2. Tick a task's checkbox to mark it done; click **Delete** to remove it.
3. Reload or reopen the page in the same browser to find your tasks still there.
4. Click **Export** to download the current list as JSON.
5. Click **Import**, choose an exported JSON file, and confirm to replace the current list. Import also accepts a plain array of `{ text, done }` objects. Imported task text is trimmed and capped at 200 characters, and `done` counts only when it is the boolean `true`.

### Stored data

- Saved list: JSON array of `{ id, text, done }` under `project-checklist:v1`.
- Export file: `{ version: 1, exportedAt, tasks: [{ text, done }] }`.
- Backup of unreadable data: raw value under `project-checklist:v1:backup`, written only when no backup exists.

## Run tests

The pure task rules and storage helpers are covered by Vitest unit tests in `tests/`.

```bash
npm test
```

To run tests in watch mode while developing:

```bash
npm run test:watch
```

Browser flows are covered by Playwright tests in `e2e/` using Chromium. Install the browser once per machine:

```bash
npx playwright install chromium
```

Then run the suite; it builds a fresh `dist/` and serves it on port 4174:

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

`npm run preview` applies the preview hardening rules: real 404 responses, security headers (including a CSP that allows same-origin scripts and styles only, with no inline scripts/styles or external CDNs and `data:` URLs only for images), immutable caching for `/assets/*`, and `no-cache` for HTML. `npm run dev` does not apply these rules. `vite preview` is not a production server, and GitHub Pages cannot set custom response headers; see [Deploy to GitHub Pages](#deploy-to-github-pages).

## Deploy to GitHub Pages

The site is configured for private indexing (`<meta name="robots" content="noindex" />` and `robots.txt` with `Disallow: /`), with no canonical link or sitemap. There is no production origin/domain configured yet. `noindex` and `Disallow` discourage search engines but do not restrict access; a Pages site is still reachable by URL.

`.github/workflows/deploy.yml` deploys `dist/` to GitHub Pages on pushes to `main` (and manual workflow dispatch):

1. Create or connect the GitHub repository and push the `main` branch.
2. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main` or run the workflow manually. `actions/configure-pages` supplies the Pages base path as `BASE_PATH` (root for a user/org site, or `/repository/` for a project site); the build emits base-aware asset URLs and a base-aware 404 home link.

GitHub Pages limitations:

- It cannot set custom response headers. Production receives the build-injected meta CSP (without `frame-ancestors`) and meta referrer policy, but not a CSP response header, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`, HSTS, or custom cache headers. Full response-header parity requires a fronting proxy/CDN.
- There is no SPA catch-all rewrite; unknown paths return the static `404.html` page.
- Preview-only headers, cache rules, and 404 routing are not applied in production.

## Out of scope

The following are deliberately not implemented:

- Editing task text in place
- Filters (All / Active / Done)
- A clear-completed action
- Task counts or remaining totals
- Accounts, cloud sync, or a backend

There is also no lint or typecheck command configured.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and element IDs |
| `src/main.js` | DOM wiring, rendering, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks with injected storage |
| `src/style.css` | Single stylesheet, with contrast tokens and reduced-motion support |
| `tests/tasks.test.js` | Unit tests for task rules and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup |
| `tests/preview-hardening.test.js` | Unit tests for base paths, preview helpers, CSP sync, and private-indexing files |
| `e2e/` | Playwright browser tests for the checklist, preview hardening, and deployment files |
| `playwright.config.js` | Chromium E2E config; builds and previews on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Private indexing (`Disallow: /`), copied to the build root |
| `public/404.html` | Static not-found page with base-aware home link, copied to the build root |
| `preview-hardening.js` | Shared base-path, CSP/meta, preview 404/header/cache helpers |
| `vite.config.js` | Sets `base` from `BASE_PATH`, registers preview hardening, scopes Vitest |
| `.github/workflows/deploy.yml` | GitHub Pages build and deployment workflow |
| `package.json` | Scripts and dev dependencies (Playwright, Vite, Vitest) |
