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
    expect(inputStyle.borderColor).toBe("rgb(111, 125, 117)");
    expect(inputStyle.placeholderColor).toBe("rgb(86, 100, 92)");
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
  const clearSearch = page.getByRole("button", { name: "Clear Search" });
  const targets = [
    input,
    page.getByRole("button", { name: "Add Task", exact: true }),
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
  const clearSearch = page.getByRole("button", { name: "Clear Search" });
  const normalTargets = [
    page.locator("#task-input"),
    page.getByRole("button", { name: "Add Task", exact: true }),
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
  expect(filterOutline).toEqual({ style: "solid", width: "2px", color: "rgb(30, 90, 72)" });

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
  expect(editOutline).toEqual({ style: "solid", width: "2px", color: "rgb(30, 90, 72)" });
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

test("forced-colors selected filter has a visible non-none Highlight outline", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("./");
  // Add a task to have a checkbox to test
  await page.locator("#task-input").fill("Task one");
  await page.locator("#task-input").press("Enter");
  await page.locator("#task-input").fill("Task two");
  await page.locator("#task-input").press("Enter");
  await expect(page.locator(".task").first()).toBeVisible();

  const group = page.getByRole("group", { name: "Filter tasks" });
  const allBtn = group.getByRole("button", { name: "All", exact: true });
  const activeBtn = group.getByRole("button", { name: "Active", exact: true });
  const doneBtn = group.getByRole("button", { name: "Done", exact: true });

  // Check that forced-colors checkbox still uses appearance: auto (existing behavior)
  // Do this before filter changes since Done filter hides active tasks
  const checkbox = page.locator(".task__checkbox").first();
  await expect(checkbox).toHaveCount(1);
  const checkboxAppearance = await checkbox.evaluate((el) => getComputedStyle(el).appearance);
  expect(checkboxAppearance).toBe("auto");

  // Helper to check pressed state via ::after pseudo-element
  const checkPressedPseudoElement = async (btn, expectPressed) => {
    const result = await btn.evaluate((el) => {
      // Get computed style of ::after pseudo-element
      const afterStyle = window.getComputedStyle(el, "::after");
      return {
        content: afterStyle.content,
        borderStyle: afterStyle.borderStyle,
        borderWidth: afterStyle.borderWidth,
        borderColor: afterStyle.borderColor,
        position: afterStyle.position,
        inset: afterStyle.inset,
      };
    });
    if (expectPressed) {
      // In forced-colors, the ::after has content: "" (empty string) not "none"
      expect(result.content).toBe('""');
      expect(result.borderStyle).toBe("solid");
      expect(result.borderWidth).not.toBe("0px");
      expect(result.borderColor).toBeTruthy(); // Highlight system color
      expect(result.position).toBe("absolute");
    } else {
      // Unpressed button should not have the pseudo-element border
      expect(result.borderWidth).toBe("0px");
    }
  };

  // Initially "All" is pressed - check ::after pseudo-element
  await expect(allBtn).toHaveAttribute("aria-pressed", "true");
  await checkPressedPseudoElement(allBtn, true);
  await checkPressedPseudoElement(activeBtn, false);
  await checkPressedPseudoElement(doneBtn, false);

  // Switch to Active filter
  await activeBtn.click();
  await expect(activeBtn).toHaveAttribute("aria-pressed", "true");
  await checkPressedPseudoElement(activeBtn, true);
  await checkPressedPseudoElement(allBtn, false);
  await checkPressedPseudoElement(doneBtn, false);

  // Switch to Done filter
  await doneBtn.click();
  await expect(doneBtn).toHaveAttribute("aria-pressed", "true");
  await checkPressedPseudoElement(doneBtn, true);
  await checkPressedPseudoElement(activeBtn, false);
  await checkPressedPseudoElement(allBtn, false);

  // Test focus-visible outline on a SELECTED filter (All)
  // Use keyboard navigation to trigger :focus-visible
  // Focus search input first, then tab to All filter (tab order: search -> All -> Active -> Done)
  await page.locator("#task-search").focus();
  await page.keyboard.press("Tab"); // All filter
  await expect(allBtn).toBeFocused();
  const focusedUnpressedOutline = await allBtn.evaluate((el) => {
    const style = getComputedStyle(el);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor, outlineOffset: style.outlineOffset };
  });
  // Focus-visible should show Highlight outline with offset
  expect(focusedUnpressedOutline.outlineStyle).toBe("solid");
  expect(focusedUnpressedOutline.outlineWidth).not.toBe("0px");
  expect(focusedUnpressedOutline.outlineColor).toBeTruthy();
  expect(focusedUnpressedOutline.outlineOffset).toBe("2px");

  // Test focus-visible outline on the PRESSED filter (Done)
  // Tab to the Done button (which is currently pressed)
  await page.keyboard.press("Tab"); // Active
  await page.keyboard.press("Tab"); // Done
  await expect(doneBtn).toBeFocused();
  const focusedPressedOutline = await doneBtn.evaluate((el) => {
    const style = getComputedStyle(el);
    return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor, outlineOffset: style.outlineOffset };
  });
  // Focus-visible should ALSO show Highlight outline with offset on pressed button
  // The ::after pseudo-element should still be visible (selected indicator)
  expect(focusedPressedOutline.outlineStyle).toBe("solid");
  expect(focusedPressedOutline.outlineWidth).not.toBe("0px");
  expect(focusedPressedOutline.outlineColor).toBeTruthy();
  expect(focusedPressedOutline.outlineOffset).toBe("2px");
  // Verify the ::after pseudo-element (selected indicator) is still present
  await checkPressedPseudoElement(doneBtn, true);
});
