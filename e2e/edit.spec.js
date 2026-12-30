import { test, expect } from "@playwright/test";

test("edit button opens an inline editor focused on the task text", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  await input.fill("Write report");
  await input.press("Enter");

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  const editInput = page.locator(".task__editor-input");
  await expect(editInput).toBeVisible();
  await expect(editInput).toBeFocused();
  await expect(editInput).toHaveValue("Write report");
  await expect(page.getByRole("button", { name: 'Save "Write report"' })).toBeVisible();
  await expect(page.getByRole("button", { name: 'Cancel editing "Write report"' })).toBeVisible();
});

test("save updates the row and cancel leaves the task unchanged", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  await input.fill("Write report");
  await input.press("Enter");

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  await page.locator(".task__editor-input").fill("Updated task");
  await page.getByRole("button", { name: 'Save "Write report"' }).click();
  await expect(page.getByRole("checkbox", { name: "Updated task" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Write report" })).toHaveCount(0);

  await page.getByRole("button", { name: 'Edit "Updated task"' }).click();
  await page.locator(".task__editor-input").fill("Cancelled change");
  await page.getByRole("button", { name: 'Cancel editing "Updated task"' }).click();
  await expect(page.getByRole("checkbox", { name: "Updated task" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Cancelled change" })).toHaveCount(0);
});
