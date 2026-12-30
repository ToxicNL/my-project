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
  await expect(editInput).toHaveAttribute("name", "edit-task");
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
  const error = page.locator(".task__editor-error");
  await expect(error).toBeVisible();
  await expect(error).toHaveText("Enter a task name. Blank edits aren't saved.");
  await expect(page.locator("#status")).toHaveText("");
  await expect(editInput).toHaveAttribute("aria-invalid", "true");
  await expect(editInput).toHaveAttribute("aria-describedby", /^edit-error-/);
  await expect(editInput).toBeFocused();
  await expect(editInput).toBeVisible();

  await editInput.fill("Valid text");
  await expect(error).toBeHidden();
  await expect(error).toHaveText("");
  await expect(editInput).not.toHaveAttribute("aria-invalid", "true");
  await expect(editInput).not.toHaveAttribute("aria-describedby");
  await expect(page.locator("#status")).toHaveText("");
  await editInput.press("Enter");
  await expect(page.getByRole("checkbox", { name: "Valid text" })).toBeVisible();
});

test("edits persist across reload and show a success status", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Write report");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("checkbox", { name: "Write report" }).check();

  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  await page.locator(".task__editor-input").fill("Updated task");
  await page.locator(".task__editor-input").press("Enter");
  await expect(page.locator("#status")).toHaveText("Task updated.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "success");

  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("project-checklist:v1")),
  );
  expect(stored).toHaveLength(1);
  expect(stored[0]).toMatchObject({ text: "Updated task", done: true });

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Updated task" })).toBeChecked();
});

test("edit storage failure keeps the error status visible and does not persist", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "project-checklist:v1";
    localStorage.setItem(key, JSON.stringify([{ id: "seed-1", text: "Write report", done: false }]));
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (itemKey, value) {
      if (itemKey === key) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSetItem.call(this, itemKey, value);
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: 'Edit "Write report"' }).click();
  await page.locator(".task__editor-input").fill("Unsaved edit");
  await page.locator(".task__editor-input").press("Enter");

  await expect(page.getByRole("checkbox", { name: "Unsaved edit" })).toBeVisible();
  await expect(page.locator("#status")).toHaveText(
    "Couldn't save to this browser's storage. Changes may be lost on reload. Export a copy before closing this tab.",
  );
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("project-checklist:v1")),
  );
  expect(stored[0].text).toBe("Write report");
});

test("opening Edit on another row restores the previous editing row", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  await input.fill("First task");
  await input.press("Enter");
  await input.fill("Second task");
  await input.press("Enter");

  await page.getByRole("button", { name: 'Edit "First task"' }).click();
  await expect(page.locator(".task__editor-input")).toHaveValue("First task");
  await page.getByRole("button", { name: 'Edit "Second task"' }).click();

  await expect(page.getByRole("checkbox", { name: "First task" })).toBeVisible();
  await expect(page.getByRole("button", { name: 'Edit "First task"' })).toBeVisible();
  await expect(page.locator(".task--editing")).toHaveCount(1);
  await expect(page.locator(".task__editor-input")).toHaveValue("Second task");
  await expect(page.locator(".task__editor-input")).toBeFocused();
});
