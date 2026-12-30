import { test, expect } from "@playwright/test";

const STORAGE_KEY = "project-checklist:v1";

test("reload persists tasks and checked state", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Persist me");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("checkbox", { name: "Persist me" }).check();

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Persist me" })).toBeChecked();
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ text: "Persist me", done: true });
});

test("storage events keep tabs in sync", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  await secondPage.goto("./");

  await page.locator("#task-input").fill("Shared task");
  await page.locator("#task-input").press("Enter");
  const secondCheckbox = secondPage.getByRole("checkbox", { name: "Shared task" });
  await expect(secondCheckbox).toBeVisible();

  await secondCheckbox.check();
  await expect(page.getByRole("checkbox", { name: "Shared task" })).toBeChecked();
});

test("1000-task cap blocks adding without changing storage", async ({ page }) => {
  const tasks = Array.from({ length: 1000 }, (_, index) => ({
    id: `seed-${index}`,
    text: `Task ${index + 1}`,
    done: false,
  }));
  await page.addInitScript(
    ({ key, items }) => {
      localStorage.setItem(key, JSON.stringify(items));
    },
    { key: STORAGE_KEY, items: tasks },
  );
  await page.goto("./");
  await expect(page.locator(".task")).toHaveCount(1000);

  const input = page.locator("#task-input");
  await input.fill("Over the limit");
  await input.press("Enter");
  await expect(page.locator("#task-error")).toContainText("You've reached the limit of 1,000 tasks.");
  await expect(page.locator("#task-error")).toBeVisible();
  await expect(page.locator("#status")).toHaveText("");
  await expect(page.locator(".task")).toHaveCount(1000);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, STORAGE_KEY)).toBe(1000);
});

test("storage write failures keep the error status visible", async ({ page }) => {
  await page.addInitScript((key) => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  }, STORAGE_KEY);
  await page.goto("./");

  const input = page.locator("#task-input");
  await input.fill("Unsaved");
  await input.press("Enter");
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.locator("#status")).toHaveText(
    "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");

  await page.getByRole("button", { name: 'Delete "Unsaved"' }).click();
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(page.locator("#status")).toHaveText(
    "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
});
