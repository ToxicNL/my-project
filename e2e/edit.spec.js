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

test("Enter saves, Escape cancels, and both restore focus to Edit", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Write report");
  await page.locator("#task-input").press("Enter");

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  const editInput = page.locator(".task__editor-input");
  await editInput.fill("Saved via keyboard");
  await editInput.press("Enter");
  await expect(page.getByRole("checkbox", { name: "Saved via keyboard" })).toBeVisible();
  await expect(page.getByRole("button", { name: 'Edit "Saved via keyboard"' })).toBeFocused();

  await page.getByRole("button", { name: 'Edit "Saved via keyboard"' }).click();
  await page.locator(".task__editor-input").fill("Not saved");
  await page.locator(".task__editor-input").press("Escape");
  await expect(page.getByRole("checkbox", { name: "Saved via keyboard" })).toBeVisible();
  await expect(page.getByRole("button", { name: 'Edit "Saved via keyboard"' })).toBeFocused();
});

test("blank edit shows an error, stays in edit mode, and has no toggle/delete controls", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Write report");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("button", { name: 'Edit "Write report"' }).click();

  const editInput = page.locator(".task__editor-input");
  await expect(page.locator(".task--editing .task__checkbox")).toHaveCount(0);
  await expect(page.locator(".task--editing .task__delete")).toHaveCount(0);
  await expect(page.locator(".task--editing .task__edit")).toHaveCount(0);

  await editInput.fill("   ");
  await editInput.press("Enter");
  await expect(page.locator("#status")).toHaveText("Enter a task name. Blank edits aren't saved.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  await expect(editInput).toHaveAttribute("aria-invalid", "true");
  await expect(editInput).toBeFocused();
  await expect(editInput).toBeVisible();

  await editInput.fill("Valid text");
  await expect(editInput).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#status")).toHaveText("");
  await editInput.press("Enter");
  await expect(page.getByRole("checkbox", { name: "Valid text" })).toBeVisible();
});
