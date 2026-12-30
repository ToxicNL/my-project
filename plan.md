# One-Page Project Checklist (Vite) — Plan

## What the program does

A single-page checklist for work/project tasks that runs entirely in the browser —
no account, server, or backend.

- Add a task by typing and pressing Enter (or clicking **Add task**). Blank
  submissions and tasks beyond the 1,000-task limit are rejected with an inline
  error that is announced to assistive technology.
- Check a task off, or delete it. Add and delete results are announced through
  the status live region.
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

- Editing task text in place
- Filters (All / Active / Done)
- Clear-completed action
- Task counts / remaining totals
- Accounts, cloud sync, or a backend

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, all element IDs, static private-indexing and referrer meta |
| `src/main.js` | DOM wiring, rendering, events, status messages, tab sync |
| `src/tasks.js` | Pure task rules: create, validate, add-error classification, import/export payloads |
| `src/storage.js` | Load, save, and backup tasks in injected storage |
| `src/style.css` | Styling (single stylesheet, ≥3:1 control borders, reduced-motion support) |
| `tests/tasks.test.js` | Unit tests for task rules, add validation, and import validation |
| `tests/storage.test.js` | Unit tests for storage load/save/backup behavior |
| `tests/preview-hardening.test.js` | Unit tests for base paths, preview helpers, CSP sync, and private-indexing files |
| `e2e/` | Playwright browser tests for keyboard, validation, persistence, import/export, preview hardening, and deployment files |
| `playwright.config.js` | Chromium E2E config; builds fresh preview on port 4174 with optional `BASE_PATH` |
| `public/robots.txt` | Copied to the build root; private indexing (`Disallow: /`) |
| `public/404.html` | Static not-found page with a base-aware home link, copied to the build root |
| `preview-hardening.js` | Shared base-path/CSP helpers and preview hardening plugin |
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
| `npm run preview` | Serve the built `dist/` locally |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Build and run the Chromium Playwright suite against preview on port 4174 (honors `BASE_PATH`) |

Install the Playwright browser once per machine with
`npx playwright install chromium` before the first E2E run.

For a subpath build (for example `/project-checklist/`), set `BASE_PATH` before
building, previewing, or running E2E. In PowerShell set
`$env:BASE_PATH = '/project-checklist/'` first.

## Data conventions

- Stored value: JSON array of `{ id, text, done }` under `project-checklist:v1`.
- Export payload: `{ version: 1, exportedAt, tasks: [{ text, done }] }`.
- Import accepts an exported object or a plain array; task text is trimmed and
  capped at 200 characters, and `done` is coerced to a boolean.
- `parseImport` classifies failures as `unsupported-version`, `too-many-tasks`,
  or `invalid`.
- Imported file size limit: 1 MiB.
- Task limit: `MAX_TASKS` (1,000); additions are blocked before state changes.
- Unreadable data is backed up to `project-checklist:v1:backup` only if no backup
  exists; an existing backup is preserved (first backup wins).
- Bump or version the storage key if the task shape changes.

## Accessibility and preview hardening

- The task input and `.btn` controls use `--control-border`/
  `--control-border-hover` (≥3:1 contrast), with `.btn--primary` using the accent
  border; lighter `--border` is decorative only.
- Initial focus stays on the document (no `autofocus`), so the first Tab reaches
  the task input.
- `npm run preview` serves real 404s, sends CSP and security headers, caches
  `/assets/*` immutably, and serves HTML with `no-cache`. The CSP allows
  same-origin scripts and styles only: no inline scripts/styles/handlers or
  external CDNs, and `data:` URLs only for images. `npm run dev` does not apply
  these rules.
- Preview middleware handles base paths: it strips the configured base when
  serving files, redirects the bare base (`/base` → `/base/`), returns 404s
  outside the base, and makes the 404 home link base-aware.
- `CONTENT_SECURITY_POLICY` and `CONTENT_SECURITY_POLICY_META` in
  `preview-hardening.js` are the single source of truth; the build-injected CSP
  meta omits `frame-ancestors` (a header-only directive).

## Deployment (GitHub Pages)

- Hosting platform: **GitHub Pages**. Root hosting (`/`) is the default; subpath
  project sites are supported through `BASE_PATH` (supplied by
  `actions/configure-pages` in the workflow).
- Indexing: **private** — `index.html` and `404.html` carry `noindex`, and
  `robots.txt` uses `Disallow: /`. No canonical link, sitemap, or `Sitemap:` line
  is added. These discourage indexing but do not restrict access.
- Production origin/domain is not decided yet.
- `.github/workflows/deploy.yml` deploys on pushes to `main` and manual dispatch:
  `contents: read`, `pages: write`, `id-token: write`; configures Pages, runs
  `npm ci` and `npm run build` with the Pages base path, uploads `dist`, and
  deploys with the Pages actions. No SPA catch-all rewrite; no `_headers`/
  `_redirects` files.
- GitHub Pages cannot set custom response headers. Production gets the meta CSP
  and meta referrer policy, but not a CSP response header,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy` header,
  `X-Frame-Options`, HSTS, or custom cache headers. Full header parity would
  require a fronting proxy/CDN (out of scope).
- Still external: choose the production origin/domain, connect the GitHub
  repository, enable Pages with GitHub Actions as the source, run the deployment,
  and verify the live URL.

## Status

Implemented and verified in the app:

- Add/check/delete, reload persistence, JSON export, and validated import with
  confirmation.
- Blank and over-limit task validation with `aria-invalid` and announced error
  messages; add/delete success statuses never overwrite storage failures.
- Keyboard flow verified on the preview build; no console errors, exceptions,
  or CSP violations.
- Base-path-aware build/preview/404 handling, private indexing meta and
  `robots.txt`, base-aware CSP build injection, GitHub Pages workflow, and
  Vitest coverage for the preview/base helpers.
- `npm test` passes all 61 unit tests; `npm run test:e2e` passes all 12
  Playwright Chromium tests at root and with `BASE_PATH=/project-checklist/`;
  `npm run build` succeeds.

Still pending before production:

- Decide the production origin/domain.
- Connect the repository to GitHub Pages, enable Actions-based Pages, run the
  deploy workflow, and verify the live deployment (including noindex and base
  paths).
- Complete manual screen-reader and real-device checks.

Intentionally skipped for the private GitHub Pages deployment: canonical link,
`public/sitemap.xml`, `robots.txt` Sitemap line, SPA catch-all rewrite, host
config files, and full custom response-header parity (unavailable without a
fronting proxy/CDN).

## Possible next steps (not scheduled)

- Edit a task in place
- Filters and a remaining-task count
- Clear-completed action
