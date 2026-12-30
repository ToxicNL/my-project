import { test, expect } from "@playwright/test";

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((part) => part + part).join("") : value;
  return [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16));
}

function luminance(rgb) {
  const channels = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(first, second) {
  const firstLum = luminance(hexToRgb(first));
  const secondLum = luminance(hexToRgb(second));
  const lighter = Math.max(firstLum, secondLum);
  const darker = Math.min(firstLum, secondLum);
  return (lighter + 0.05) / (darker + 0.05);
}

test("color tokens meet contrast requirements", async ({ page }) => {
  await page.goto("./");
  const vars = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const names = [
      "--text",
      "--muted",
      "--surface",
      "--row-hover",
      "--input-bg",
      "--placeholder",
      "--control-border",
      "--control-border-hover",
      "--accent",
      "--danger",
      "--success",
    ];
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
  });

  expect(contrastRatio(vars["--text"], vars["--surface"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--muted"], vars["--surface"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--muted"], vars["--row-hover"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--placeholder"], vars["--input-bg"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--control-border"], vars["--surface"])).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(vars["--control-border-hover"], vars["--surface"])).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(vars["--accent"], vars["--surface"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--danger"], vars["--surface"])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(vars["--success"], vars["--surface"])).toBeGreaterThanOrEqual(4.5);

  for (const selector of ["#task-input", "#task-search"]) {
    const inputStyle = await page.locator(selector).evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        borderColor: style.borderTopColor,
        placeholderColor: getComputedStyle(element, "::placeholder").color,
      };
    });
    expect(inputStyle.borderColor).toBe("rgb(118, 130, 148)");
    expect(inputStyle.placeholderColor).toBe("rgb(104, 112, 131)");
  }
});

test("primary controls meet 44px target sizes on desktop", async ({ page }) => {
  await page.goto("./");
  const input = page.locator("#task-input");
  await input.fill("First task");
  await input.press("Enter");
  await input.fill("Second task");
  await input.press("Enter");

  const search = page.locator("#task-search");
  await search.fill("task");
  const clearSearch = page.getByRole("button", { name: "Clear search" });
  const targets = [
    input,
    page.getByRole("button", { name: "Add task", exact: true }),
    search,
    clearSearch,
    page.getByRole("button", { name: "All", exact: true }),
    page.getByRole("button", { name: "Active", exact: true }),
    page.getByRole("button", { name: "Done", exact: true }),
    page.getByRole("button", { name: "Export", exact: true }),
    page.getByRole("button", { name: "Import", exact: true }),
    page.locator("#clear-completed-btn"),
    page.locator(".task__label").first(),
    page.locator(".task__edit").first(),
    page.locator(".task__delete").first(),
  ];
  for (const target of targets) {
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(44);
    if ((await target.evaluate((element) => element.tagName)) === "BUTTON") {
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  }

  await page.locator(".task__edit").first().click();
  for (const selector of [".task__editor-input", ".task__save", ".task__cancel"]) {
    const target = page.locator(selector);
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(44);
    if (selector !== ".task__editor-input") {
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  }
  await page.locator(".task__cancel").click();

  await page.getByRole("button", { name: 'Delete "Second task"' }).click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  await expect(undo).toBeVisible();
  const undoBox = await undo.boundingBox();
  expect(undoBox).not.toBeNull();
  expect(undoBox.height).toBeGreaterThanOrEqual(44);
  expect(undoBox.width).toBeGreaterThanOrEqual(44);
});

test("touch targets meet 48px sizes on coarse pointers", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("./");
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);

  await page.locator("#task-input").fill("Touch task");
  await page.locator("#task-input").press("Enter");
  const search = page.locator("#task-search");
  await search.fill("touch");
  const clearSearch = page.getByRole("button", { name: "Clear search" });
  const normalTargets = [
    page.locator("#task-input"),
    page.getByRole("button", { name: "Add task", exact: true }),
    search,
    clearSearch,
    page.getByRole("button", { name: "All", exact: true }),
    page.getByRole("button", { name: "Active", exact: true }),
    page.getByRole("button", { name: "Done", exact: true }),
    page.getByRole("button", { name: "Export", exact: true }),
    page.getByRole("button", { name: "Import", exact: true }),
    page.locator("#clear-completed-btn"),
    page.locator(".task__label").first(),
    page.locator(".task__edit").first(),
    page.locator(".task__delete").first(),
  ];
  for (const target of normalTargets) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(48);
    if ((await target.evaluate((element) => element.tagName)) === "BUTTON") {
      expect(box.width).toBeGreaterThanOrEqual(48);
    }
  }

  await page.locator(".task__edit").first().click();
  for (const selector of [".task__editor-input", ".task__save", ".task__cancel"]) {
    const target = page.locator(selector);
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    expect(box.height).toBeGreaterThanOrEqual(48);
    if (selector !== ".task__editor-input") {
      expect(box.width).toBeGreaterThanOrEqual(48);
    }
  }
  await page.locator(".task__cancel").click();

  await page.locator(".task__delete").first().click();
  const undo = page.getByRole("button", { name: "Undo delete" });
  const undoBox = await undo.boundingBox();
  expect(undoBox).not.toBeNull();
  expect(undoBox.height).toBeGreaterThanOrEqual(48);
  expect(undoBox.width).toBeGreaterThanOrEqual(48);
  await context.close();
});

test("keyboard focus-visible outlines appear on filter and edit buttons", async ({ page }) => {
  await page.goto("./");
  await page.locator("#task-input").fill("Focus task");
  await page.locator("#task-input").press("Enter");

  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const allFilter = page.getByRole("button", { name: "All", exact: true });
  await expect(allFilter).toBeFocused();
  const filterOutline = await allFilter.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
  });
  expect(filterOutline).toEqual({ style: "solid", width: "2px", color: "rgb(37, 99, 235)" });

  for (let index = 0; index < 10; index++) {
    const isEditFocused = await page.evaluate(() =>
      String(document.activeElement?.className || "").includes("task__edit"),
    );
    if (isEditFocused) break;
    await page.keyboard.press("Tab");
  }
  const editButton = page.locator(".task__edit").first();
  await expect(editButton).toBeFocused();
  const editOutline = await editButton.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
  });
  expect(editOutline).toEqual({ style: "solid", width: "2px", color: "rgb(37, 99, 235)" });
});

test("reduced motion removes transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.locator("#task-input").fill("Motion task");
  await page.locator("#task-input").press("Enter");
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  for (const selector of [".task-form__input", ".task-search__input", ".btn", ".task"]) {
    const duration = await page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(duration).toBe("0s");
  }
});
