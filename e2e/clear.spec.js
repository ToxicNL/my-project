import { test, expect } from "@playwright/test";

test("Clear completed is disabled without completed tasks and shows a count", async ({ page }) => {
  await page.goto("./");
  const clearButton = page.locator("#clear-completed-btn");
  await expect(clearButton).toBeDisabled();
  await expect(clearButton).toHaveText("Clear completed");

  const input = page.locator("#task-input");
  for (const name of ["First", "Second"]) {
    await input.fill(name);
    await input.press("Enter");
  }

  await page.getByRole("checkbox", { name: "First" }).check();
  await expect(clearButton).toBeEnabled();
  await expect(clearButton).toHaveText("Clear completed (1)");

  await page.getByRole("checkbox", { name: "Second" }).check();
  await expect(clearButton).toHaveText("Clear completed (2)");

  await page.getByRole("checkbox", { name: "First" }).uncheck();
  await expect(clearButton).toHaveText("Clear completed (1)");

  await page.getByRole("checkbox", { name: "Second" }).uncheck();
  await expect(clearButton).toBeDisabled();
  await expect(clearButton).toHaveText("Clear completed");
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
