import { test, expect } from "@playwright/test";

const STORAGE_KEY = "project-checklist:v1";

test("filter controls select with mouse and keyboard", async ({ page }) => {
  await page.goto("./");
  const group = page.getByRole("group", { name: "Filter tasks" });
  await expect(group).toBeVisible();

  const all = group.getByRole("button", { name: "All", exact: true });
  const active = group.getByRole("button", { name: "Active", exact: true });
  const done = group.getByRole("button", { name: "Done", exact: true });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveAttribute("aria-pressed", "false");
  await expect(done).toHaveAttribute("aria-pressed", "false");

  await active.click();
  await expect(active).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");

  await done.focus();
  await page.keyboard.press("Space");
  await expect(done).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveAttribute("aria-pressed", "false");

  await all.focus();
  await page.keyboard.press("Enter");
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(done).toHaveAttribute("aria-pressed", "false");
});

test("filters render matching tasks while storage keeps the full list", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  for (const name of ["Active task", "Done task"]) {
    await input.fill(name);
    await input.press("Enter");
  }
  await page.getByRole("checkbox", { name: "Done task" }).check();

  const group = page.getByRole("group", { name: "Filter tasks" });
  const all = group.getByRole("button", { name: "All", exact: true });
  const active = group.getByRole("button", { name: "Active", exact: true });
  const done = group.getByRole("button", { name: "Done", exact: true });

  await done.click();
  await expect(page.getByRole("checkbox", { name: "Done task" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Active task" })).toHaveCount(0);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, STORAGE_KEY)).toBe(2);

  await active.click();
  await expect(page.getByRole("checkbox", { name: "Active task" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done task" })).toHaveCount(0);

  await done.click();
  await input.fill("Another active task");
  await input.press("Enter");
  await expect(page.locator(".task")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "Done task" })).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, STORAGE_KEY)).toBe(3);
  await expect(page.locator("#task-form")).toBeVisible();

  await all.click();
  await expect(page.locator(".task")).toHaveCount(3);
});

test("filter views show distinct empty states and keep the add form visible", async ({ page }) => {
  await page.goto("./");
  const emptyState = page.locator("#empty-state");
  await expect(emptyState).toBeVisible();
  await expect(emptyState).toHaveText("No tasks yet. Add your first one above.");

  const input = page.locator("#task-input");
  await input.fill("Done task");
  await input.press("Enter");
  await page.getByRole("checkbox", { name: "Done task" }).check();

  const group = page.getByRole("group", { name: "Filter tasks" });
  await group.getByRole("button", { name: "Active", exact: true }).click();
  await expect(emptyState).toBeVisible();
  await expect(emptyState).toHaveText("No active tasks. Everything is done.");
  await expect(page.locator("#task-form")).toBeVisible();

  await group.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("checkbox", { name: "Done task" }).uncheck();
  await group.getByRole("button", { name: "Done", exact: true }).click();
  await expect(emptyState).toBeVisible();
  await expect(emptyState).toHaveText("No completed tasks yet.");
  await expect(page.locator("#task-form")).toBeVisible();
});
