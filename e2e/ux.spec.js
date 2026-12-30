import { test, expect } from "@playwright/test";

const STORAGE_KEY = "project-checklist:v1";
const LONG_TASK = "W".repeat(200);
const LONG_URL = `https://example.com/${"a".repeat(80)}`;

test("long tasks wrap without horizontal overflow at 320, 768, and 1280px", async ({ page }) => {
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    const input = page.locator("#task-input");
    await input.fill(LONG_TASK);
    await input.press("Enter");
    await input.fill(LONG_URL);
    await input.press("Enter");

    const overflow = await page.evaluate(() => {
      const list = document.querySelector("#task-list");
      return {
        document: document.documentElement.scrollWidth <= window.innerWidth,
        body: document.body.scrollWidth <= window.innerWidth,
        list: list.scrollWidth <= list.clientWidth + 1,
      };
    });
    expect(overflow).toEqual({ document: true, body: true, list: true });

    const firstRow = page.locator(".task").first();
    await expect(firstRow.locator(".task__text")).toHaveText(LONG_TASK);

    if (width === 320) {
      const layout = await firstRow.evaluate((row) => {
        const label = row.querySelector(".task__label").getBoundingClientRect();
        const actions = row.querySelector(".task__actions").getBoundingClientRect();
        return {
          labelBottom: label.bottom,
          actionsTop: actions.top,
          height: row.getBoundingClientRect().height,
        };
      });
      expect(layout.actionsTop).toBeGreaterThanOrEqual(layout.labelBottom - 1);
      expect(layout.height).toBeLessThan(600);

      await page.locator(".task__edit").first().click();
      const editorLayout = await page.evaluate(() => {
        const app = document.querySelector(".app").getBoundingClientRect();
        const editor = document.querySelector(".task__editor").getBoundingClientRect();
        const input = document.querySelector(".task__editor-input").getBoundingClientRect();
        const buttons = [...document.querySelectorAll(".task__editor .btn")].map((button) =>
          button.getBoundingClientRect(),
        );
        return {
          editorInsideApp: editor.left >= app.left && editor.right <= app.right + 1,
          inputInsideEditor: input.left >= editor.left && input.right <= editor.right + 1,
          buttonsInsideApp: buttons.every(
            (rect) => rect.left >= app.left && rect.right <= app.right + 1,
          ),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      expect(editorLayout).toEqual({
        editorInsideApp: true,
        inputInsideEditor: true,
        buttonsInsideApp: true,
        overflow: false,
      });
      await page.locator(".task__editor-input").press("Escape");
    }
  }
});

test("Tab order follows the form, search, filters, task controls, and footer actions", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key }) => {
      localStorage.setItem(key, JSON.stringify([{ id: "seed", text: "Done task", done: true }]));
    },
    { key: STORAGE_KEY },
  );
  await page.goto("./");

  const expected = [
    { id: "task-input" },
    { type: "submit" },
    { id: "task-search" },
    { filter: "all" },
    { filter: "active" },
    { filter: "done" },
    { className: "task__checkbox" },
    { className: "task__edit" },
    { className: "task__delete" },
    { id: "export-btn" },
    { id: "import-btn" },
    { id: "clear-completed-btn" },
  ];

  for (const target of expected) {
    await page.keyboard.press("Tab");
    const active = await page.evaluate(() => ({
      id: document.activeElement.id,
      type: document.activeElement.getAttribute("type"),
      filter: document.activeElement.dataset.filter,
      className: document.activeElement.className,
    }));
    if (target.id) expect(active.id).toBe(target.id);
    if (target.type) expect(active.type).toBe(target.type);
    if (target.filter) expect(active.filter).toBe(target.filter);
    if (target.className) expect(active.className.split(/\s+/)).toContain(target.className);
  }
});

test("status messages wrap within the viewport at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("./");

  await page.locator("#import-input").setInputFiles({
    name: "unsupported.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 2, tasks: [] })),
  });

  const status = page.locator("#status");
  await expect(status).toHaveText(
    "That checklist export uses a version this app doesn't support. Export a fresh file from this app.",
  );
  await expect(status).toHaveAttribute("data-tone", "error");

  const layout = await page.evaluate(() => {
    const statusElement = document.querySelector("#status");
    const statusRect = statusElement.getBoundingClientRect();
    const appRect = document.querySelector(".app").getBoundingClientRect();
    return {
      statusLeft: statusRect.left,
      statusRight: statusRect.right,
      appLeft: appRect.left,
      appRight: appRect.right,
      scrollWidth: statusElement.scrollWidth,
      clientWidth: statusElement.clientWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  expect(layout.overflow).toBe(false);
  expect(layout.statusLeft).toBeGreaterThanOrEqual(layout.appLeft);
  expect(layout.statusRight).toBeLessThanOrEqual(layout.appRight + 1);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
});
