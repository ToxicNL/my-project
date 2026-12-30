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

## Build and preview

Create a production build in `dist/` (generated; do not edit by hand):

```bash
npm run build
```

Serve the built `dist/` locally:

```bash
npm run preview
```

`npm run preview` applies the preview hardening rules: real 404 responses, security headers (including a CSP that allows same-origin scripts and styles only, with no inline scripts/styles or external CDNs and `data:` URLs only for images), immutable caching for `/assets/*`, and `no-cache` for HTML. `npm run dev` does not apply these rules. Production hosting must mirror them; `vite preview` is not a production server.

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
| `e2e/` | Playwright browser tests for the checklist and preview hardening |
| `playwright.config.js` | Chromium E2E config; builds and previews on port 4174 |
| `public/robots.txt` | Copied to the build root |
| `public/404.html` | Static not-found page copied to the build root |
| `vite.config.js` | Preview-only 404s, security headers/CSP, and caching rules |
| `package.json` | Scripts and dev dependencies (Playwright, Vite, Vitest) |
