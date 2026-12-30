import { test, expect } from "@playwright/test";

test("filter controls expose a selected state and work with the keyboard", async ({ page }) => {
  await page.goto("./");

  const group = page.getByRole("group", { name: "Filter tasks" });
  await expect(group).toBeVisible();
  const all = page.getByRole("button", { name: "All", exact: true });
  const active = page.getByRole("button", { name: "Active", exact: true });
  const done = page.getByRole("button", { name: "Done", exact: true });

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
