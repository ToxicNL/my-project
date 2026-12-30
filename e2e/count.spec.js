import { test, expect } from "@playwright/test";

test("remaining count updates on add, toggle, edit, and delete", async ({ page }) => {
  await page.goto("./");
  const count = page.locator("#remaining-count");
  const input = page.locator("#task-input");

  await expect(count).toHaveText("0 tasks left");

  await input.fill("Alpha");
  await input.press("Enter");
  await expect(count).toHaveText("1 task left");

  await input.fill("Beta");
  await input.press("Enter");
  await expect(count).toHaveText("2 tasks left");

  const alpha = page.getByRole("checkbox", { name: "Alpha" });
  await alpha.check();
  await expect(count).toHaveText("1 task left");
  await alpha.uncheck();
  await expect(count).toHaveText("2 tasks left");

  await page.getByRole("button", { name: 'Edit "Beta"' }).click();
  await page.locator(".task__editor-input").fill("Beta edited");
  await page.locator(".task__editor-input").press("Enter");
  await expect(count).toHaveText("2 tasks left");

  await page.getByRole("button", { name: 'Delete "Beta edited"' }).click();
  await expect(count).toHaveText("1 task left");

  await alpha.check();
  await expect(count).toHaveText("0 tasks left");
});

test("remaining count updates on import and storage sync", async ({ page, context }) => {
  const secondPage = await context.newPage();
  await page.goto("./");
  await secondPage.goto("./");

  await page.locator("#task-input").fill("Shared");
  await page.locator("#task-input").press("Enter");
  await expect(page.locator("#remaining-count")).toHaveText("1 task left");
  await expect(secondPage.locator("#remaining-count")).toHaveText("1 task left");

  const dialogPromise = page.waitForEvent("dialog");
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
  await (await dialogPromise).accept();

  await expect(page.locator("#remaining-count")).toHaveText("1 task left");
  await expect(secondPage.locator("#remaining-count")).toHaveText("1 task left");
});
