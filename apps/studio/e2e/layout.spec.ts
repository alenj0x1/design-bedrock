import type { Locator, Page } from "@playwright/test";
import { expect, hexField, openStudio, openView, setSeed, test } from "./fixtures.ts";

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Visible, inside the window from side to side, and the element a tap on its center reaches. */
async function expectReachable(page: Page, control: Locator) {
  await control.scrollIntoViewIfNeeded();
  await expect(control).toBeVisible();
  await expect(control).toBeInViewport({ ratio: 1 });
  const box = await control.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  // Nothing covers it: the element at its center is the control or inside it.
  const hit = await control.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return top !== null && (element === top || element.contains(top) || top.contains(element));
  });
  expect(hit).toBe(true);
}

test("the page never scrolls sideways and its main controls are reachable", async ({ page }) => {
  await openStudio(page);
  await expectNoSidewaysScroll(page);

  for (const control of [
    page.getByRole("textbox", { name: "Theme name" }),
    page.getByRole("button", { name: "Undo" }),
    page.getByRole("button", { name: "Redo" }),
    page.getByRole("radiogroup", { name: "Mode" }),
    page.getByRole("button", { name: "Language: Español" }),
    page.getByRole("button", { name: "Share" }),
    page.getByRole("button", { name: "Export" }),
    page.getByRole("tab", { name: "Components" }),
    page.getByRole("tab", { name: /^Contrast/ }),
    page.locator('iframe[title="Preview of the theme"]'),
    hexField(page),
    page.getByRole("slider", { name: "Radius" }),
    page.getByRole("button", { name: /^Typeface/ }),
  ]) {
    await expectReachable(page, control);
  }

  // A control at the end of the panel can be used too.
  const reduced = page.getByRole("switch", { name: "Preview with reduced motion" });
  await expectReachable(page, reduced);
  await reduced.click();
  await expect(reduced).toHaveAttribute("aria-checked", "true");

  await setSeed(page, "#0a8f3c");
  await expectNoSidewaysScroll(page);
});

test("the section bar moves only the panel and stays in view", async ({ page }) => {
  await openStudio(page);
  const pageScroll = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      return { top: root.scrollTop, extra: root.scrollHeight - root.clientHeight };
    });
  expect((await pageScroll()).extra).toBeLessThanOrEqual(0);

  for (const name of ["Motion", "Type", "Space", "Shape", "Color"]) {
    const button = page.getByRole("button", { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-current", "true");
    expect((await pageScroll()).top).toBe(0);
    for (const other of ["Color", "Shape", "Space", "Type", "Motion"]) {
      await expect(page.getByRole("button", { name: other, exact: true })).toBeInViewport({
        ratio: 1,
      });
    }
  }
});

test("the views and the Export dialog fit the window", async ({ page }) => {
  await openStudio(page);
  for (const name of ["Tokens", "Contrast"] as const) {
    await openView(page, name);
    await expect(page.getByRole("tabpanel", { name })).toBeVisible();
    await expectNoSidewaysScroll(page);
  }

  await page.getByRole("radio", { name: "Dark" }).click();
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toBeVisible();
  await expectReachable(page, dialog.getByRole("button", { name: "Close" }));
  await expectReachable(page, dialog.getByRole("button", { name: "Download" }));
  await expectReachable(page, dialog.getByRole("radio", { name: "Link" }));
  await expectNoSidewaysScroll(page);
});

/** Controls in an accessibility snapshot that have no name, such as `- radio [checked]`. */
async function unnamedControls(scope: Locator): Promise<string[]> {
  const snapshot = await scope.ariaSnapshot();
  const roles = "button|radio|tab|switch|slider|textbox|searchbox|checkbox|option|combobox";
  return snapshot
    .split("\n")
    .filter((line) => new RegExp(`^\\s*- (?:${roles})(?: \\[|:|$)`).test(line));
}

test("every control has a name", async ({ page }) => {
  await openStudio(page);
  expect(await unnamedControls(page.locator("body"))).toEqual([]);
  for (const name of ["Tokens", "Contrast"] as const) {
    await openView(page, name);
    expect(await unnamedControls(page.locator("body"))).toEqual([]);
  }

  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  for (const tab of ["Theme file", "CSS", "Code", "Link"]) {
    await dialog.getByRole("radio", { name: tab }).click();
    await expect(dialog.getByRole("radio", { name: tab })).toHaveAttribute("aria-checked", "true");
    expect(await unnamedControls(dialog)).toEqual([]);
  }
});
