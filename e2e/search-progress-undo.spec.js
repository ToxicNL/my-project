import { test, expect } from "@playwright/test";

const STORAGE_KEY = "project-checklist:v1";
const SAVE_ERROR =
  "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.";

async function addTask(page, text) {
  await page.locator("#task-input").fill(text);
  await page.locator("#task-input").press("Enter");
}

async function importTasks(page, tasks, accept = true) {
  const dialogPromise = page.waitForEvent("dialog");
  await page.locator("#import-input").setInputFiles({
    name: "import.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, tasks })),
  });
  const dialog = await dialogPromise;
  if (accept) await dialog.accept();
  else await dialog.dismiss();
}

test("search filters live, combines with filters, and supports shortcuts and empty states", async ({
  page,
}) => {
  await page.goto("./");
  const search = page.locator("#task-search");
  const clearSearch = page.getByRole("button", { name: "Clear Search" });
  const emptyState = page.locator("#empty-state");

  for (const text of ["Write report", "Buy milk", "Read report"]) {
    await addTask(page, text);
  }
  await page.getByRole("checkbox", { name: "Read report" }).check();
  await expect(clearSearch).toBeHidden();

  await search.fill("  REPORT ");
  await expect(clearSearch).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.getByRole("checkbox", { name: "Write report" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Read report" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Buy milk" })).toHaveCount(0);
  await expect(page.locator("#remaining-count")).toHaveText("2 tasks left");
  await expect(page.locator("#task-progress-label")).toHaveText("1 of 3 done");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, STORAGE_KEY)).toBe(3);

  const group = page.getByRole("group", { name: "Filter tasks" });
  await group.getByRole("button", { name: "Active", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Write report" })).toBeVisible();

  await group.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Read report" })).toBeVisible();

  await search.fill("missing");
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(emptyState).toBeVisible();
  await expect(emptyState).toHaveText("No tasks match your search.");
  await expect(page.locator("#task-progress")).toBeVisible();
  await expect(page.locator("#task-progress-label")).toHaveText("1 of 3 done");
  await expect(page.locator("#remaining-count")).toHaveText("2 tasks left");

  await clearSearch.click();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  await expect(clearSearch).toBeHidden();
  await expect(page.locator(".task")).toHaveCount(1);

  await group.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(3);

  await page.locator("#task-input").blur();
  await page.keyboard.press("/");
  await expect(search).not.toBeFocused();
  await expect(page.locator("#task-input")).not.toBeFocused();

  await search.focus();
  await page.keyboard.type("milk");
  await expect(search).toHaveValue("milk");
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Buy milk" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("");
  await expect(page.locator(".task")).toHaveCount(3);
  await expect(search).toBeFocused();
  await expect(clearSearch).toBeHidden();

  await search.fill("milk");
  await group.getByRole("button", { name: "Active", exact: true }).click();
  await expect(page).toHaveURL(/\?filter=active$/);
  await page.reload();
  await expect(search).toHaveValue("");
  await expect(group.getByRole("button", { name: "Active", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.getByRole("checkbox", { name: "Write report" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Buy milk" })).toBeVisible();
});

test("search combines with add, toggle, and edit mutations", async ({ page }) => {
  await page.goto("./");
  const search = page.locator("#task-search");

  await addTask(page, "Write report");
  await addTask(page, "Buy milk");
  await search.fill("report");
  await expect(page.locator(".task")).toHaveCount(1);

  await addTask(page, "Report draft");
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.locator("#status")).toHaveText("Task added.");
  await addTask(page, "Unrelated");
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.locator("#status")).toHaveText("Task added.");
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, STORAGE_KEY)).toBe(4);

  const group = page.getByRole("group", { name: "Filter tasks" });
  await group.getByRole("button", { name: "Active", exact: true }).click();
  await page.getByRole("checkbox", { name: "Report draft" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Report draft" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Write report" })).toBeFocused();
  expect(
    await page.evaluate(
      (key) =>
        JSON.parse(localStorage.getItem(key)).find((task) => task.text === "Report draft").done,
      STORAGE_KEY,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  await page.locator(".task__editor-input").fill("Renamed note");
  await page.locator(".task__editor-input").press("Enter");
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(page.locator("#empty-state")).toHaveText("No tasks match your search.");
  await expect(page.locator("#task-input")).toBeFocused();
  await expect(page.locator("#status")).toHaveText("Task updated.");
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).some((task) => task.text === "Renamed note"),
      STORAGE_KEY,
    ),
  ).toBe(true);

  await group.getByRole("button", { name: "All", exact: true }).click();
  await search.fill("note");
  await expect(page.getByRole("checkbox", { name: "Renamed note" })).toBeVisible();
  await page.getByRole("button", { name: 'Edit "Renamed note"' }).click();
  await page.locator(".task__editor-input").fill("Note updated");
  await page.locator(".task__editor-input").press("Enter");
  await expect(page.getByRole("checkbox", { name: "Note updated" })).toBeVisible();
  await expect(page.getByRole("button", { name: 'Edit "Note updated"' })).toBeFocused();

  await page.getByRole("button", { name: 'Edit "Note updated"' }).click();
  await expect(page.locator(".task--editing")).toHaveCount(1);
  await search.fill("Note");
  await expect(page.locator(".task--editing")).toHaveCount(0);
  await expect(page.getByRole("button", { name: 'Edit "Note updated"' })).toBeVisible();
});

test("progress tracks the full list independently of filters and search", async ({ page }) => {
  await page.goto("./");
  const progress = page.locator("#task-progress");
  const bar = page.locator("#task-progress-bar");
  const label = page.locator("#task-progress-label");

  await expect(progress).toBeHidden();
  await expect(label).toHaveText("0 of 0 done");
  await expect(bar).toHaveAttribute("max", "1");
  await expect(bar).toHaveAttribute("value", "0");

  await addTask(page, "One");
  await expect(progress).toBeVisible();
  await expect(label).toHaveText("0 of 1 done");

  await addTask(page, "Two");
  await addTask(page, "Three");
  await page.getByRole("checkbox", { name: "Two" }).check();
  await expect(label).toHaveText("1 of 3 done");
  await expect(bar).toHaveAttribute("max", "3");
  await expect(bar).toHaveAttribute("value", "1");
  await expect(page.locator("#remaining-count")).toHaveText("2 tasks left");

  const group = page.getByRole("group", { name: "Filter tasks" });
  await group.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(label).toHaveText("1 of 3 done");
  await expect(progress).toBeVisible();

  await page.locator("#task-search").fill("zzz");
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(label).toHaveText("1 of 3 done");
  await expect(page.locator("#remaining-count")).toHaveText("2 tasks left");

  await page.locator("#clear-search-btn").click();
  await group.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: 'Delete "One"' }).click();
  await expect(label).toHaveText("1 of 2 done");
  await expect(bar).toHaveAttribute("max", "2");
  await expect(bar).toHaveAttribute("value", "1");

  const dialogPromise = page.waitForEvent("dialog");
  const clearClick = page.locator("#clear-completed-btn").click();
  const dialog = await dialogPromise;
  await dialog.accept();
  await clearClick;
  await expect(label).toHaveText("0 of 1 done");
  await expect(bar).toHaveAttribute("max", "1");
  await expect(bar).toHaveAttribute("value", "0");

  await page.getByRole("button", { name: 'Delete "Three"' }).click();
  await expect(progress).toBeHidden();
  await expect(label).toHaveText("0 of 0 done");
  await expect(bar).toHaveAttribute("max", "1");
  await expect(bar).toHaveAttribute("value", "0");
});

test("undo restores a deleted task in its original position and persists", async ({ page }) => {
  await page.goto("./");
  for (const text of ["First", "Second", "Third"]) {
    await addTask(page, text);
  }
  await page.getByRole("checkbox", { name: "Second" }).check();

  await page.getByRole("button", { name: 'Delete "Second"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();
  await expect(page.locator("#status")).toHaveText("Task deleted. Undo available.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "success");
  await expect(page.getByRole("checkbox", { name: "Third" })).toBeFocused();
  await expect(page.locator(".task")).toHaveCount(2);

  await undo.click();
  await expect(page.locator(".task__text")).toHaveText(["First", "Second", "Third"]);
  await expect(page.getByRole("checkbox", { name: "Second" })).toBeChecked();
  await expect(page.locator("#status")).toHaveText("Task restored.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "success");
  await expect(undo).toBeHidden();
  await expect(page.locator("#task-input")).toBeFocused();
  await expect(page.locator("#task-progress-label")).toHaveText("1 of 3 done");
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(stored.map(({ text, done }) => ({ text, done }))).toEqual([
    { text: "First", done: false },
    { text: "Second", done: true },
    { text: "Third", done: false },
  ]);

  await page.reload();
  await expect(page.locator(".task__text")).toHaveText(["First", "Second", "Third"]);
  await expect(page.getByRole("checkbox", { name: "Second" })).toBeChecked();
  await expect(page.locator("#undo-btn")).toBeHidden();
});

test("undo restores cleared tasks and an imported-over list", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  for (const text of ["Keep active", "Done one", "Done two"]) {
    await addTask(page, text);
  }
  await page.getByRole("checkbox", { name: "Done one" }).check();
  await page.getByRole("checkbox", { name: "Done two" }).check();

  const clearDialogPromise = page.waitForEvent("dialog");
  const clearClick = page.locator("#clear-completed-btn").click();
  const clearDialog = await clearDialogPromise;
  expect(clearDialog.message()).toBe("Clear 2 completed tasks?");
  await clearDialog.accept();
  await clearClick;

  await expect(page.locator("#status")).toHaveText("Cleared 2 completed tasks. Undo available.");
  const clearUndo = page.getByRole("button", { name: "Undo clear completed" });
  await expect(clearUndo).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.locator("#clear-completed-btn")).toBeDisabled();
  await clearUndo.click();

  await expect(page.locator(".task__text")).toHaveText(["Keep active", "Done one", "Done two"]);
  await expect(page.getByRole("checkbox", { name: "Done one" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Done two" })).toBeChecked();
  await expect(page.locator("#status")).toHaveText("Restored 2 completed tasks.");
  await expect(clearUndo).toBeHidden();
  await expect(input).toBeFocused();
  await expect(page.locator("#clear-completed-btn")).toHaveText("Clear Completed (2)");
  await expect(page.locator("#task-progress-label")).toHaveText("2 of 3 done");

  await addTask(page, "Existing one");
  await addTask(page, "Existing two");
  await importTasks(page, [
    { text: "Imported active", done: false },
    { text: "Imported done", done: true },
  ]);
  await expect(page.locator("#status")).toHaveText("Imported 2 tasks. Undo available.");
  const importUndo = page.getByRole("button", { name: "Undo import" });
  await expect(importUndo).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.locator("#task-progress-label")).toHaveText("1 of 2 done");

  await importUndo.click();
  await expect(page.locator(".task__text")).toHaveText([
    "Keep active",
    "Done one",
    "Done two",
    "Existing one",
    "Existing two",
  ]);
  await expect(page.locator("#status")).toHaveText("Previous list restored.");
  await expect(importUndo).toBeHidden();
  await expect(input).toBeFocused();
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(stored).toHaveLength(5);
});

test("undo expires after 8 seconds, is one level deep, and clears on other actions", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await addTask(page, "First");
  await addTask(page, "Second");
  await addTask(page, "Third");

  await page.getByRole("button", { name: 'Delete "First"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();
  await page.clock.runFor(4000);
  await expect(undo).toBeVisible();
  await expect(page.locator("#status")).toHaveText("Task deleted. Undo available.");
  await page.clock.runFor(4001);
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");

  await page.getByRole("button", { name: 'Delete "Second"' }).click();
  await expect(undo).toBeVisible();
  await page.getByRole("button", { name: 'Delete "Third"' }).click();
  await expect(undo).toBeVisible();
  await page.getByRole("group", { name: "Filter tasks" }).getByRole("button", { name: "All" }).click();
  await page.locator("#task-search").fill("x");
  await expect(undo).toBeVisible();
  await page.locator("#clear-search-btn").click();
  await undo.click();
  await expect(page.locator(".task__text")).toHaveText(["Third"]);
  await expect(page.getByRole("checkbox", { name: "Second" })).toHaveCount(0);

  await addTask(page, "Keep");
  await page.getByRole("button", { name: 'Delete "Third"' }).click();
  await expect(undo).toBeVisible();
  await addTask(page, "Added");
  await expect(page.locator("#status")).toHaveText("Task added.");
  await expect(undo).toBeHidden();
  await expect(page.locator(".task__text")).toHaveText(["Keep", "Added"]);

  await page.getByRole("button", { name: 'Delete "Added"' }).click();
  await expect(undo).toBeVisible();
  await page.getByRole("checkbox", { name: "Keep" }).check();
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");

  await page.getByRole("button", { name: 'Delete "Keep"' }).click();
  await expect(undo).toBeVisible();
  await page.locator("#import-input").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{not json"),
  });
  await expect(page.locator("#status")).toHaveText(
    "That file isn't valid JSON. Choose a JSON checklist export.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(undo).toBeHidden();
});

test("app storage sync and reload clear pending undo", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  await secondPage.goto("./");
  await addTask(page, "Shared");

  await page.getByRole("button", { name: 'Delete "Shared"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();

  await secondPage.locator("#task-input").fill("From other tab");
  await secondPage.locator("#task-input").press("Enter");
  await expect(page.getByRole("checkbox", { name: "From other tab" })).toBeVisible();
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");

  await page.getByRole("button", { name: 'Delete "From other tab"' }).click();
  await expect(undo).toBeVisible();
  await page.reload();
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");
  await expect(page.locator("#task-progress")).toBeHidden();
});

test("storage failure on delete shows an error without offering undo", async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify([{ id: "seed", text: "Seeded", done: false }]));
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  }, STORAGE_KEY);
  await page.goto("./");
  await page.getByRole("button", { name: 'Delete "Seeded"' }).click();
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(page.locator("#status")).toHaveText(SAVE_ERROR);
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(page.locator("#undo-btn")).toBeHidden();
});

test("storage failure during undo keeps an error and does not confirm success", async ({
  page,
}) => {
  await page.goto("./");
  await addTask(page, "Undo me");
  await page.getByRole("button", { name: 'Delete "Undo me"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();

  await page.evaluate((key) => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  }, STORAGE_KEY);
  await undo.click();

  await expect(page.getByRole("checkbox", { name: "Undo me" })).toBeVisible();
  await expect(page.locator("#status")).toHaveText(SAVE_ERROR);
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(undo).toBeHidden();
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(stored).toEqual([]);
});

test("search, progress, status, and undo fit at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("./");
  await addTask(page, `Long task ${"W".repeat(120)}`);
  await addTask(page, "Other task");

  await page.locator("#task-search").fill("long");
  await page.getByRole("button", { name: /^Delete "Long task/ }).click();
  await expect(page.locator("#status")).toHaveText("Task deleted. Undo available.");
  await expect(page.getByRole("button", { name: "Undo delete" })).toBeVisible();
  await expect(page.locator("#clear-search-btn")).toBeVisible();
  await expect(page.locator("#task-progress")).toBeVisible();

  const layout = await page.evaluate(() => {
    const app = document.querySelector(".app").getBoundingClientRect();
    const elements = [
      ".task-search",
      "#task-progress",
      ".status-row",
      "#undo-btn",
      "#clear-search-btn",
    ].map((selector) => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return {
        selector,
        inside: rect.left >= app.left && rect.right <= app.right + 1,
      };
    });
    const status = document.querySelector("#status");
    return {
      documentOverflow: document.documentElement.scrollWidth > window.innerWidth,
      bodyOverflow: document.body.scrollWidth > window.innerWidth,
      elements,
      statusFits: status.scrollWidth <= status.clientWidth + 1,
    };
  });
  expect(layout.documentOverflow).toBe(false);
  expect(layout.bodyOverflow).toBe(false);
  expect(layout.statusFits).toBe(true);
  expect(layout.elements.every((entry) => entry.inside)).toBe(true);
});
