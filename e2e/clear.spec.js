import { test, expect } from "@playwright/test";

test("Clear Completed is disabled without completed tasks and shows a count", async ({ page }) => {
  await page.goto("./");
  const clearButton = page.locator("#clear-completed-btn");
  await expect(clearButton).toBeDisabled();
  await expect(clearButton).toHaveText("Clear Completed");

  const input = page.locator("#task-input");
  for (const name of ["First", "Second"]) {
    await input.fill(name);
    await input.press("Enter");
  }

  await page.getByRole("checkbox", { name: "First" }).check();
  await expect(clearButton).toBeEnabled();
  await expect(clearButton).toHaveText("Clear Completed (1)");

  await page.getByRole("checkbox", { name: "Second" }).check();
  await expect(clearButton).toHaveText("Clear Completed (2)");

  await page.getByRole("checkbox", { name: "First" }).uncheck();
  await expect(clearButton).toHaveText("Clear Completed (1)");

  await page.getByRole("checkbox", { name: "Second" }).uncheck();
  await expect(clearButton).toBeDisabled();
  await expect(clearButton).toHaveText("Clear Completed");
});

test("focus leaves Clear completed when it becomes disabled in another tab", async ({
  page,
  context,
}) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  await page.locator("#task-input").fill("Done task");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("checkbox", { name: "Done task" }).check();
  await secondPage.goto("./");

  const clearButton = page.locator("#clear-completed-btn");
  await expect(clearButton).toBeEnabled();
  await clearButton.focus();
  await expect(clearButton).toBeFocused();

  await secondPage.getByRole("checkbox", { name: "Done task" }).uncheck();
  await expect(clearButton).toBeDisabled();
  await expect(page.locator("#task-input")).toBeFocused();
});

test("clearing completed tasks confirms, removes only completed tasks, and reports the result", async ({
  page,
}) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  for (const name of ["Keep active", "Done one", "Done two"]) {
    await input.fill(name);
    await input.press("Enter");
  }
  await page.getByRole("checkbox", { name: "Done one" }).check();
  await page.getByRole("checkbox", { name: "Done two" }).check();

  const dialogPromise = page.waitForEvent("dialog");
  const clickPromise = page.locator("#clear-completed-btn").click();
  const dialog = await dialogPromise;
  expect(dialog.message()).toBe("Clear 2 completed tasks?");
  await dialog.accept();
  await clickPromise;

  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Keep active" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done one" })).toHaveCount(0);
  await expect(page.locator("#remaining-count")).toHaveText("1 task left");
  await expect(page.locator("#clear-completed-btn")).toBeDisabled();
  await expect(page.locator("#clear-completed-btn")).toHaveText("Clear Completed");
  await expect(page.locator("#status")).toHaveText("Cleared 2 completed tasks. Undo available.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "success");
  await expect(page.getByRole("button", { name: "Undo clear completed" })).toBeVisible();
  await expect(input).toBeFocused();

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("project-checklist:v1")));
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ text: "Keep active", done: false });
});

test("cancelling clear keeps completed tasks", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Done task");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("checkbox", { name: "Done task" }).check();

  const dialogPromise = page.waitForEvent("dialog");
  const clickPromise = page.locator("#clear-completed-btn").click();
  const dialog = await dialogPromise;
  expect(dialog.message()).toBe("Clear 1 completed task?");
  await dialog.dismiss();
  await clickPromise;

  await expect(page.getByRole("checkbox", { name: "Done task" })).toBeChecked();
  await expect(page.locator("#clear-completed-btn")).toHaveText("Clear Completed (1)");
});

test("storage failure during clear keeps the error status", async ({ page }) => {
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "project-checklist:v1") {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return originalSetItem.call(this, key, value);
    };
  });
  await page.goto("./");
  const input = page.locator("#task-input");
  await input.fill("Done task");
  await input.press("Enter");
  await page.getByRole("checkbox", { name: "Done task" }).check();

  const dialogPromise = page.waitForEvent("dialog");
  const clickPromise = page.locator("#clear-completed-btn").click();
  const dialog = await dialogPromise;
  await dialog.accept();
  await clickPromise;

  await expect(page.locator(".task")).toHaveCount(0);
  await expect(page.locator("#status")).toHaveText(
    "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(page.locator("#remaining-count")).toHaveText("0 tasks left");
  await expect(page.locator("#clear-completed-btn")).toBeDisabled();
  await expect(input).toBeFocused();
});
