import { test, expect } from "@playwright/test";

const STORAGE_KEY = "project-checklist:v1";
const BACKUP_KEY = "project-checklist:v1:backup";
const SAVE_ERROR =
  "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.";

async function addTask(page, text) {
  await page.locator("#task-input").fill(text);
  await page.locator("#task-input").press("Enter");
}

test("empty submission uses the inline error instead of native validation", async ({ page }) => {
  await page.goto("./");
  const form = page.locator("#task-form");
  const input = page.locator("#task-input");
  const error = page.locator("#task-error");

  expect(await form.evaluate((element) => element.noValidate)).toBe(true);
  await page.getByRole("button", { name: "Add Task", exact: true }).click();

  await expect(error).toBeVisible();
  await expect(error).toHaveText("Enter a task name. Blank tasks aren't added.");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toBeFocused();
  await expect(page.locator("#status")).toHaveText("");
  await expect(page.locator(".task")).toHaveCount(0);

  await input.fill("Real task");
  await expect(error).toBeHidden();
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
  await input.press("Enter");
  await expect(page.locator(".task")).toHaveCount(1);
});

test("delete focus skips an editing row in both directions", async ({ page }) => {
  await page.goto("./");
  for (const text of ["First", "Second", "Third"]) await addTask(page, text);

  await page.getByRole("button", { name: 'Edit "Second"' }).click();
  await page.getByRole("button", { name: 'Delete "First"' }).click();
  await expect(page.getByRole("checkbox", { name: "Third" })).toBeFocused();

  await page.getByRole("button", { name: 'Delete "Third"' }).click();
  await expect(page.locator("#task-input")).toBeFocused();
});

test("delete focus skips a preceding editing row", async ({ page }) => {
  await page.goto("./");
  for (const text of ["First", "Second", "Third"]) await addTask(page, text);

  await page.getByRole("button", { name: 'Edit "Second"' }).click();
  await page.getByRole("button", { name: 'Delete "Third"' }).click();
  await expect(page.getByRole("checkbox", { name: "First" })).toBeFocused();
});

test("edit save that leaves search moves focus to the next visible Edit button", async ({
  page,
}) => {
  await page.goto("./");
  for (const text of ["One alpha", "Two alpha", "Three alpha"]) await addTask(page, text);

  await page.locator("#task-search").fill("alpha");
  await page.getByRole("button", { name: 'Edit "One alpha"' }).click();
  await page.locator(".task__editor-input").fill("One beta");
  await page.locator(".task__editor-input").press("Enter");

  await expect(page.getByRole("checkbox", { name: "One beta" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: 'Edit "Two alpha"' })).toBeFocused();
});

test("IME composition Escape does not cancel edit or clear search", async ({ page }) => {
  await page.goto("./");
  await addTask(page, "Write report");

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  const editInput = page.locator(".task__editor-input");
  await editInput.evaluate((element) => {
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true }),
    );
  });
  await expect(page.locator(".task--editing")).toHaveCount(1);
  await expect(editInput).toBeVisible();
  await editInput.press("Escape");
  await expect(page.locator(".task--editing")).toHaveCount(0);

  const search = page.locator("#task-search");
  await search.fill("report");
  await search.evaluate((element) => {
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true }),
    );
  });
  await expect(search).toHaveValue("report");
  await search.press("Escape");
  await expect(search).toHaveValue("");
});

test("undo timer pauses while hovered, then expires after leaving", async ({ page }) => {
  await page.clock.install();
  await page.goto("./");
  await addTask(page, "Hover task");

  await page.getByRole("button", { name: 'Delete "Hover task"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();

  await page.locator(".status-row").hover();
  await page.clock.runFor(9000);
  await expect(undo).toBeVisible();

  await page.mouse.move(0, 0);
  await page.clock.runFor(8001);
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");
});

test("undo timer pauses while focused and resumes after focus leaves", async ({ page }) => {
  await page.clock.install();
  await page.goto("./");
  await addTask(page, "Focus task");

  await page.getByRole("button", { name: 'Delete "Focus task"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await undo.focus();
  await page.clock.runFor(9000);
  await expect(undo).toBeVisible();

  await page.locator("#task-input").focus();
  await page.clock.runFor(8001);
  await expect(undo).toBeHidden();
  await expect(page.locator("#status")).toHaveText("");
  await expect(page.locator("#task-input")).toBeFocused();
});

test("clearing undo while its button is focused moves focus to the task input", async ({
  page,
  context,
}) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  await secondPage.goto("./");
  await addTask(page, "Shared");

  await page.getByRole("button", { name: 'Delete "Shared"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await undo.focus();
  await expect(undo).toBeFocused();

  await addTask(secondPage, "From other tab");
  await expect(page.getByRole("checkbox", { name: "From other tab" })).toBeVisible();
  await expect(undo).toBeHidden();
  await expect(page.locator("#task-input")).toBeFocused();
});

test("filter state syncs with the URL while preserving the base path and other params", async ({
  page,
}) => {
  await page.goto("./?filter=done&keep=1");
  const group = page.getByRole("group", { name: "Filter tasks" });
  const pathBefore = new URL(page.url()).pathname;

  await expect(group.getByRole("button", { name: "Done", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await group.getByRole("button", { name: "Active", exact: true }).click();
  const url = new URL(page.url());
  expect(url.pathname).toBe(pathBefore);
  expect(url.searchParams.get("filter")).toBe("active");
  expect(url.searchParams.get("keep")).toBe("1");

  await group.getByRole("button", { name: "All", exact: true }).click();
  expect(new URL(page.url()).searchParams.has("filter")).toBe(false);
  expect(new URL(page.url()).searchParams.get("keep")).toBe("1");

  await page.goto("./?filter=unknown");
  await expect(group.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("import storage failure keeps imported tasks visible with an error and no undo", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  }, STORAGE_KEY);
  await page.goto("./");
  await addTask(page, "Existing");

  const dialogPromise = page.waitForEvent("dialog");
  await page.locator("#import-input").setInputFiles({
    name: "import.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        tasks: [
          { text: "Imported one", done: false },
          { text: "Imported two", done: true },
        ],
      }),
    ),
  });
  await (await dialogPromise).accept();

  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.getByRole("checkbox", { name: "Imported one" })).toBeVisible();
  await expect(page.locator("#status")).toHaveText(
    "Imported 2 tasks, but couldn't save to this browser's storage. Export a copy before closing this tab.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(page.locator("#undo-btn")).toBeHidden();
});

test("unreadable stored data is backed up and preserves an existing backup", async ({ page }) => {
  await page.addInitScript(
    ({ key, backupKey }) => {
      localStorage.setItem(key, "{broken");
      localStorage.setItem(backupKey, "older backup");
    },
    { key: STORAGE_KEY, backupKey: BACKUP_KEY },
  );
  await page.goto("./");

  await expect(page.locator("#status")).toHaveText(
    "Saved tasks couldn't be read. New changes may overwrite them.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  const values = await page.evaluate(
    ({ key, backupKey }) => ({
      main: localStorage.getItem(key),
      backup: localStorage.getItem(backupKey),
    }),
    { key: STORAGE_KEY, backupKey: BACKUP_KEY },
  );
  expect(values).toEqual({ main: "{broken", backup: "older backup" });
  await expect(page.locator("#empty-state")).toBeVisible();
});

test("unreadable stored data creates a backup before later saves", async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, "{broken");
  }, STORAGE_KEY);
  await page.goto("./");

  await expect(page.locator("#status")).toHaveText(
    "Saved tasks couldn't be read. The unreadable data was backed up before any new changes are saved.",
  );
  expect(
    await page.evaluate((backupKey) => localStorage.getItem(backupKey), BACKUP_KEY),
  ).toBe("{broken");
});

test("foundation styles and metadata follow the design and interface guidelines", async ({
  page,
}) => {
  await page.goto("./");
  await addTask(page, "Style task");

  expect(await page.locator('meta[name="theme-color"]').getAttribute("content")).toBe("#dde5df");
  const details = await page.evaluate(async () => {
    await document.fonts.ready;
    const root = getComputedStyle(document.documentElement);
    const button = getComputedStyle(document.querySelector(".btn"));
    const task = getComputedStyle(document.querySelector(".task"));
    const checkbox = getComputedStyle(document.querySelector(".task__checkbox"));
    const heading = getComputedStyle(document.querySelector("h1"));
    const summary = getComputedStyle(document.querySelector("#remaining-count"));
    return {
      touchAction: button.touchAction,
      overscrollBehavior: root.overscrollBehaviorY,
      contentVisibility: task.contentVisibility,
      checkboxAppearance: checkbox.appearance,
      searchCancelRule: [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .find((rule) => rule.selectorText?.includes("::-webkit-search-cancel-button"))
        ?.style.display,
      headingWrap: heading.textWrapStyle,
      summaryNumeric: summary.fontVariantNumeric,
      fontLoaded: document.fonts.check('16px "Atkinson Hyperlegible Next"'),
    };
  });

  expect(details.touchAction).toBe("manipulation");
  expect(details.overscrollBehavior).toBe("none");
  expect(details.contentVisibility).toBe("auto");
  expect(details.checkboxAppearance).toBe("none");
  expect(details.searchCancelRule).toBe("none");
  expect(details.summaryNumeric).toContain("tabular-nums");
  expect(details.fontLoaded).toBe(true);
  expect(details.headingWrap).toBe("balance");
});

test("export preserves storage error status and does not overwrite with success", async ({ page }) => {
  await page.addInitScript((key) => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  }, STORAGE_KEY);
  await page.goto("./");
  await addTask(page, "First task");

  // Verify storage error is shown
  await expect(page.locator("#status")).toHaveText(SAVE_ERROR);
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");

  // Click Export and accept download
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^project-checklist-\d{4}-\d{2}-\d{2}\.json$/);

  // Status should still show the storage error, not "Exported..."
  await expect(page.locator("#status")).toHaveText(SAVE_ERROR);
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(page.locator("#status")).not.toHaveText(/Exported/);
});

test("row DOM nodes are reused across filter/search rerenders when tasks remain visible", async ({ page }) => {
  await page.goto("./");
  await addTask(page, "Task A");
  await addTask(page, "Task B");
  await addTask(page, "Task C");

  // Capture initial row elements and their IDs
  const initialRows = await page.locator(".task").elementHandles();
  const firstRowHandle = initialRows[0];
  const secondRowHandle = initialRows[1];
  const thirdRowHandle = initialRows[2];
  const firstId = await firstRowHandle.evaluate((el) => el.dataset.id);
  const secondId = await secondRowHandle.evaluate((el) => el.dataset.id);
  const thirdId = await thirdRowHandle.evaluate((el) => el.dataset.id);

  // Switch to Active filter (all tasks are active initially)
  const group = page.getByRole("group", { name: "Filter tasks" });
  await group.getByRole("button", { name: "Active", exact: true }).click();

  // Rows should be the same DOM nodes (filter all -> active, all tasks still visible)
  const activeRows = await page.locator(".task").elementHandles();
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [firstRowHandle, activeRows[0]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [secondRowHandle, activeRows[1]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [thirdRowHandle, activeRows[2]])).toBe(true);

  // Switch to Done filter (no tasks visible)
  await group.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(0);

  // Switch back to All - rows should be recreated but with same IDs
  await group.getByRole("button", { name: "All", exact: true }).click();
  const allRows = await page.locator(".task").elementHandles();
  // After removal and re-render, nodes may be new but should have same IDs
  const allRowIds = await Promise.all(
    allRows.map((row) => row.evaluate((el) => el.dataset.id))
  );
  expect(allRowIds).toEqual([firstId, secondId, thirdId]);

  // Search narrowing with matching subset
  await page.locator("#task-search").fill("Task A");
  const searchRows = await page.locator(".task").elementHandles();
  await expect(page.locator(".task")).toHaveCount(1);
  // The visible row should be the same DOM node as the original Task A row
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [firstRowHandle, searchRows[0]])).toBe(true);

  // Clear search - all rows visible again, same nodes
  await page.locator("#clear-search-btn").click();
  const clearedRows = await page.locator(".task").elementHandles();
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [firstRowHandle, clearedRows[0]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [secondRowHandle, clearedRows[1]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [thirdRowHandle, clearedRows[2]])).toBe(true);

  // Toggle a different task (Task B) - Task B row should be updated in place
  await page.getByRole("checkbox", { name: "Task B" }).click();
  const afterToggleRows = await page.locator(".task").elementHandles();
  // Task A and C should be same nodes
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [firstRowHandle, afterToggleRows[0]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [thirdRowHandle, afterToggleRows[2]])).toBe(true);
  // Task B row should be same node (updated in place via class toggle)
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [secondRowHandle, afterToggleRows[1]])).toBe(true);

  // Edit Task C - row should be replaced
  await page.getByRole("button", { name: 'Edit "Task C"' }).click();
  await page.locator(".task__editor-input").fill("Task C Updated");
  await page.locator(".task__editor-input").press("Enter");
  const afterEditRows = await page.locator(".task").elementHandles();
  // Task A and B should be same nodes
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [firstRowHandle, afterEditRows[0]])).toBe(true);
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [secondRowHandle, afterEditRows[1]])).toBe(true);
  // Task C row should be NEW (replaced by edit)
  expect(await page.evaluate(([a, b]) => a.isSameNode(b), [thirdRowHandle, afterEditRows[2]])).toBe(false);
  expect(await afterEditRows[2].evaluate((el) => el.dataset.id)).toBe(thirdId); // Same ID
  expect(await afterEditRows[2].evaluate((el) => el.querySelector(".task__text").textContent)).toBe("Task C Updated");
});
