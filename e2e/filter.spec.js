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

test("toggling removes rows from the active view and moves focus predictably", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  for (const name of ["First", "Second", "Third"]) {
    await input.fill(name);
    await input.press("Enter");
  }
  const group = page.getByRole("group", { name: "Filter tasks" });
  const activeButton = group.getByRole("button", { name: "Active", exact: true });

  await activeButton.click();
  await page.getByRole("checkbox", { name: "First" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "First" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Second" })).toBeFocused();

  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Second" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Third" })).toBeFocused();

  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Third" })).toHaveCount(0);
  await expect(page.locator("#empty-state")).toHaveText("No active tasks. Everything is done.");
  await expect(input).toBeFocused();

  await group.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".task")).toHaveCount(3);
  await page.getByRole("checkbox", { name: "Third" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Third" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Second" })).toBeFocused();
});

test("edit, delete, import, clear, storage sync, and reload respect the active filter", async ({
  page,
  context,
}) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  const input = page.locator("#task-input");
  for (const name of ["Active task", "Done task"]) {
    await input.fill(name);
    await input.press("Enter");
  }
  await page.getByRole("checkbox", { name: "Done task" }).check();
  const group = page.getByRole("group", { name: "Filter tasks" });
  const activeButton = group.getByRole("button", { name: "Active", exact: true });
  const doneButton = group.getByRole("button", { name: "Done", exact: true });
  const emptyState = page.locator("#empty-state");

  await activeButton.click();
  await expect(page.getByRole("checkbox", { name: "Active task" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Done task" })).toHaveCount(0);

  await page.getByRole("button", { name: 'Edit "Active task"' }).click();
  await page.locator(".task__editor-input").fill("Edited active");
  await page.locator(".task__editor-input").press("Enter");
  await expect(page.getByRole("checkbox", { name: "Edited active" })).toBeVisible();
  await expect(activeButton).toHaveAttribute("aria-pressed", "true");

  await doneButton.click();
  await expect(page.getByRole("checkbox", { name: "Done task" })).toBeVisible();
  await page.getByRole("button", { name: 'Delete "Done task"' }).click();
  await expect(page.getByRole("checkbox", { name: "Done task" })).toHaveCount(0);
  await expect(emptyState).toHaveText("No completed tasks yet.");

  const importDialogPromise = page.waitForEvent("dialog");
  await page.locator("#import-input").setInputFiles({
    name: "import.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        tasks: [
          { text: "Imported active", done: false },
          { text: "Imported done", done: true },
        ],
      }),
    ),
  });
  const importDialog = await importDialogPromise;
  await importDialog.accept();
  await expect(page.locator("#status")).toHaveText("Imported 2 tasks. Undo available.");
  await expect(page.getByRole("checkbox", { name: "Imported done" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Imported active" })).toHaveCount(0);

  let clearDialogMessage = "";
  page.once("dialog", async (dialog) => {
    clearDialogMessage = dialog.message();
    await dialog.accept();
  });
  await page.locator("#clear-completed-btn").click();
  expect(clearDialogMessage).toBe("Clear 1 completed task?");
  await expect(emptyState).toHaveText("No completed tasks yet.");
  await expect(page.locator("#remaining-count")).toHaveText("1 task left");
  await expect(page.locator("#clear-completed-btn")).toBeDisabled();
  await expect(input).toBeFocused();

  await secondPage.goto("./");
  await secondPage.locator("#task-input").fill("Synced done");
  await secondPage.locator("#task-input").press("Enter");
  await secondPage.getByRole("checkbox", { name: "Synced done" }).check();
  await expect(page.getByRole("checkbox", { name: "Synced done" })).toBeVisible();
  await secondPage.getByRole("checkbox", { name: "Synced done" }).uncheck();
  await expect(page.getByRole("checkbox", { name: "Synced done" })).toHaveCount(0);
  await expect(emptyState).toHaveText("No completed tasks yet.");

  await expect(page).toHaveURL(/\?filter=done$/);
  await page.reload();
  await expect(group.getByRole("button", { name: "Done", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(emptyState).toHaveText("No completed tasks yet.");
  await expect(page.locator(".task")).toHaveCount(0);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);
  expect(stored.map((task) => task.text)).toEqual(["Imported active", "Synced done"]);
});

test("invalid filter URL normalizes to All, preserves other params", async ({ page }) => {
  // Load with invalid filter and extra param
  await page.goto("./?filter=invalid&x=1");

  // All should be pressed, URL should have x=1 but no filter param
  const group = page.getByRole("group", { name: "Filter tasks" });
  await expect(group.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const url = new URL(page.url());
  expect(url.searchParams.get("filter")).toBeNull();
  expect(url.searchParams.get("x")).toBe("1");

  // Navigate to a valid filter - URL should update
  await group.getByRole("button", { name: "Active", exact: true }).click();
  await expect(group.getByRole("button", { name: "Active", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(new URL(page.url()).searchParams.get("filter")).toBe("active");
  expect(new URL(page.url()).searchParams.get("x")).toBe("1");

  // Click All again - filter param should be removed
  await group.getByRole("button", { name: "All", exact: true }).click();
  expect(new URL(page.url()).searchParams.has("filter")).toBe(false);
  expect(new URL(page.url()).searchParams.get("x")).toBe("1");
});
