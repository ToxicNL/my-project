import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("export downloads a valid JSON payload", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Export me");
  await page.locator("#task-input").press("Enter");
  await page.getByRole("checkbox", { name: "Export me" }).check();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^project-checklist-\d{4}-\d{2}-\d{2}\.json$/);
  const filePath = await download.path();
  const payload = JSON.parse(await readFile(filePath, "utf8"));
  expect(payload.version).toBe(1);
  expect(payload.exportedAt).toEqual(expect.any(String));
  expect(payload.tasks).toEqual([{ text: "Export me", done: true }]);
});

test("import replaces tasks after confirmation", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Existing");
  await page.locator("#task-input").press("Enter");

  const dialogPromise = page.waitForEvent("dialog");
  await page.locator("#import-input").setInputFiles({
    name: "import.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        tasks: [
          { text: "Imported one", done: false },
          { text: "Imported two", done: true },
        ],
      }),
    ),
  });
  const dialog = await dialogPromise;
  expect(dialog.message()).toContain("Replace your current 1 task with 2 imported tasks?");
  await dialog.accept();

  await expect(page.locator("#status")).toHaveText("Imported 2 tasks. Undo available.");
  await expect(page.locator("#status")).toHaveAttribute("data-tone", "success");
  await expect(page.getByRole("button", { name: "Undo import" })).toBeVisible();
  await expect(page.locator(".task")).toHaveCount(2);
  await expect(page.getByRole("checkbox", { name: "Imported one" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Imported two" })).toBeChecked();
  await expect(page.getByText("Existing")).toHaveCount(0);
});

test("rejected imports keep existing tasks", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Existing");
  await page.locator("#task-input").press("Enter");
  const input = page.locator("#import-input");

  const cases = [
    {
      name: "invalid.json",
      buffer: Buffer.from("{not json"),
      message: "That file isn't valid JSON. Choose a JSON checklist export.",
    },
    {
      name: "unsupported.json",
      buffer: Buffer.from(JSON.stringify({ version: 2, tasks: [] })),
      message:
        "That checklist export uses a version this app doesn't support. Export a fresh file from this app.",
    },
    {
      name: "too-many.json",
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          tasks: Array.from({ length: 1001 }, () => ({ text: "Task", done: false })),
        }),
      ),
      message: "That checklist has too many tasks. Imports must contain 1,000 tasks or fewer.",
    },
    {
      name: "invalid-shape.json",
      buffer: Buffer.from(JSON.stringify({ tasks: "nope" })),
      message: "That file doesn't look like a checklist export. Choose a JSON file exported from this app.",
    },
    {
      name: "oversized.json",
      buffer: Buffer.alloc(1024 * 1024 + 1, 0x61),
      message: "That file is too large. Imports must be 1\u00a0MiB or smaller.",
    },
  ];

  for (const testCase of cases) {
    await input.setInputFiles({
      name: testCase.name,
      mimeType: "application/json",
      buffer: testCase.buffer,
    });
    await expect(page.locator("#status")).toHaveText(testCase.message);
    await expect(page.locator("#status")).toHaveAttribute("data-tone", "error");
    await expect(page.getByText("Existing")).toBeVisible();
    await expect(page.locator(".task")).toHaveCount(1);
  }
});
