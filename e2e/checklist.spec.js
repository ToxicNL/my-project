import { test, expect } from "@playwright/test";

const STATUS = "#status";

test("keyboard flow supports add, check, delete, and focus management", async ({ page }) => {
  await page.goto("./");

  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.locator("#task-input")).toBeFocused();

  await page.keyboard.type("Write report");
  await page.keyboard.press("Enter");
  await expect(page.locator(STATUS)).toHaveText("Task added.");
  await expect(page.locator(STATUS)).toHaveAttribute("data-tone", "success");
  const checkbox = page.getByRole("checkbox", { name: "Write report" });
  await expect(checkbox).toBeVisible();
  await expect(page.getByRole("button", { name: 'Delete "Write report"' })).toBeVisible();
  await expect(page.locator("#task-input")).toBeFocused();

  await checkbox.focus();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(page.locator(".task")).toHaveClass(/task--done/);
  await expect(page.locator(STATUS)).toHaveText("");

  await page.getByRole("button", { name: 'Delete "Write report"' }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".task")).toHaveCount(0);
  await expect(page.locator("#empty-state")).toBeVisible();
  await expect(page.locator("#task-input")).toBeFocused();
  await expect(page.locator(STATUS)).toHaveText("Task deleted. Undo available.");
  await expect(page.locator(STATUS)).toHaveAttribute("data-tone", "success");
});

test("delete focuses the next task checkbox when one remains", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");

  await input.fill("First");
  await input.press("Enter");
  await input.fill("Second");
  await input.press("Enter");

  await page.getByRole("button", { name: 'Delete "First"' }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("checkbox", { name: "Second" })).toBeFocused();
  await expect(page.locator(".task")).toHaveCount(1);
});

test("whitespace submission shows an inline error that clears on input", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  const error = page.locator("#task-error");

  await input.fill("   ");
  await input.press("Enter");
  await expect(error).toBeVisible();
  await expect(error).toHaveText("Enter a task name. Blank tasks aren't added.");
  await expect(page.locator(STATUS)).toHaveText("");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAttribute("aria-describedby", "task-error");
  await expect(input).toBeFocused();
  await expect(page.locator(".task")).toHaveCount(0);

  await input.fill("   x");
  await expect(error).toBeHidden();
  await expect(error).toHaveText("");
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
  await expect(input).not.toHaveAttribute("aria-describedby");
  await expect(page.locator(STATUS)).toHaveText("");
});
