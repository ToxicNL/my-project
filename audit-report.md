# Audit Report — Project Checklist

**Date:** 2026-12-30  
**Audited commit:** `9c97701` (read-only audit; no source changes)  
**Scope:** Performance, accessibility, SEO, security/best practices, design, and test/doc alignment.

## Result

**0 Critical · 0 High · 2 Medium · 5 Low / coverage gaps**

The app is in strong shape. Performance is excellent, accessibility is solid with one forced-colors issue, security/preview hardening is well configured, and the Field Ledger design is cohesive from 320–1280 px without overflow. Tests and documentation match the implementation.

## Evidence

| Signal | Result |
|---|---|
| Unit tests | 88/88 passing |
| E2E (root and `/project-checklist/` base path) | 62/62 passing, 13 specs |
| Benchmarks | 3/3 groups passing |
| Build weight (gzip, excluding WOFF2) | 10,339 B root · 10,364 B subpath |
| 1,000-task load (lab, 3 runs) | 114–118 ms wall · LCP ~156–160 ms · CLS 0 |
| 1,000-task interactions | Search 0.3–0.5 ms · filter 1.3–1.8 ms · toggle 0.4–0.5 ms · edit 2.6–2.9 ms |
| Slow-font test (1.8 s delayed WOFF2) | CLS 0, font loaded |
| Responsive check (320 / 390 / 768 / 1280) | No horizontal overflow, no targets below 44 px |
| Contrast checks | All AA (text/surface 13.66:1; muted/surface 5.71:1; control border/surface 3.96:1; pressed filter 7.96:1) |
| Console / network errors | 0 |
| Dependencies | `npm audit` 0 vulnerabilities; no outdated packages |

Verified in Chromium against a fresh production preview: security headers on HTML, 404, and hashed assets; immutable asset caching; no-cache HTML; CSP; focus order and visible outlines; inline field errors; filter URL sync; delete/undo focus; IME-safe Escape; storage-failure messaging.

## Findings

### Medium

1. **Selected filter is indistinguishable in forced-colors mode** — `src/style.css:284-293`, `src/style.css:662-667`  
   Pressed and unpressed filters render identically (white background, black border and text) under `forced-colors: active`; only `aria-pressed` differs.  
   **Fix:** add a forced-colors rule for `.task-filters__btn[aria-pressed="true"]` (for example, a 2 px `Highlight` border/inset outline) and cover it with E2E.

2. **Export success overwrites a persistent storage error** — `src/main.js:667-685`, `src/main.js:832-841`  
   If saving to `localStorage` fails, the failed add shows a persistent error, but clicking Export replaces it with `Exported 1 task.` and a success tone. This hides a possible data-loss condition and conflicts with the documented invariant.  
   **Fix:** preserve the storage error tone/message during export (or show confirmation separately) and add a regression test.

### Low / coverage gaps

3. **Undo timer uses wall-clock time** — `src/main.js:857,869,876` — `Date.now()` can drift if the system clock changes; use `performance.now()`.

4. **Invalid `?filter=` values are not normalized** — `src/main.js:232-241` — `?filter=invalid` displays All but leaves the invalid value in the URL; normalize on load and `popstate`.

5. **Preview path containment checks before resolving symlinks** — `preview-hardening.js:185-198` — `statSync` follows symlinks; resolve the real path first (`realpathSync`/`lstatSync`). Preview-only and theoretical for this static build.

6. **Dead legacy status checks** — `src/main.js:144`, `src/main.js:408` — older checks against `EMPTY_TASK_MESSAGE`/`EMPTY_EDIT_MESSAGE` on `#status` are unreachable now that field errors render inline. Remove them.

7. **Row-cache reconciliation lacks direct assertions** — `src/main.js:462-532` — row reuse is only indirectly covered. Add a test that unchanged row nodes are reused while changed/removed rows are refreshed.

## Accepted deviations

- Light-only theme (`color-scheme: light`, matching `theme-color`); dark mode is not implemented.
- Search is intentionally ephemeral; only `?filter=` is persisted in the URL.
- Straight apostrophes remain in error copy (typographic polish, not a failure).
- `keyCode === 229` is an intentional fallback alongside `event.isComposing`.
- GitHub Pages receives only the meta CSP and referrer policy; full headers require a fronting proxy. `public/robots.txt` on a project subpath is not origin-root, though the `noindex` meta remains effective.
- No skip link: the page has a single main region with no navigation, and the first Tab reaches the task input.

## Recommended priority

1. Fix forced-colors selected-filter indication.
2. Preserve storage errors across Export, with a regression test.
3. Remove dead status checks and add row-cache assertions.
4. Address the remaining low-priority robustness, URL hygiene, and preview items.
5. Complete the pending manual screen-reader and real-device checks in `todo.md`.

## Verification after remediation

- `npm test`
- `npm run test:e2e` at the default root and with `BASE_PATH=/project-checklist/`
- `npm run test:bench`
- `npm run build`
- Re-check forced-colors, keyboard navigation, and export-after-storage-failure in a browser.
- Field Core Web Vitals and manual screen-reader/device validation remain pending.
