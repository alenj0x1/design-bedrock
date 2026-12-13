import {
  channels,
  DEFAULT_ACCENT,
  expect,
  hexField,
  openStudio,
  preview,
  setSeed,
  styleIn,
  test,
} from "./fixtures.ts";

const GREEN = "#0a8f3c";

test("a new accent color reaches the preview", async ({ page }) => {
  await openStudio(page);
  const solid = styleIn(preview(page), ".pv-btn.pv-solid", "background-color");
  const before = await solid();
  const [r, g, b] = channels(before);
  expect(b).toBeGreaterThan(Math.max(r, g));

  await setSeed(page, GREEN);
  await expect.poll(solid).not.toBe(before);
  const [r2, g2, b2] = channels(await solid());
  expect(g2).toBeGreaterThan(Math.max(r2, b2));

  // The picker next to the field follows the typed seed.
  await expect(page.getByLabel("Pick Accent")).toHaveValue(GREEN);
});

test("an invalid hex says so and keeps the last color", async ({ page }) => {
  await openStudio(page);
  const field = hexField(page);
  await field.fill("#12");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Write a color like #7c3aed")).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveValue(DEFAULT_ACCENT);
  await expect(field).toHaveAttribute("aria-invalid", "false");
});

test("undo and redo walk the history", async ({ page, isMobile }) => {
  await openStudio(page);
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  const field = hexField(page);
  await expect(undo).toBeDisabled();

  await setSeed(page, GREEN);
  await expect(undo).toBeEnabled();

  await undo.click();
  await expect(field).toHaveValue(DEFAULT_ACCENT);
  await expect(undo).toBeDisabled();

  // A phone has no Redo button; only a keyboard shortcut redoes there.
  if (isMobile) {
    await expect(redo).toBeHidden();
    await page.keyboard.press("Control+Shift+Z");
    await expect(field).toHaveValue(GREEN);
  } else {
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(field).toHaveValue(GREEN);
    await expect(redo).toBeDisabled();
  }

  // The shortcuts act outside text fields.
  await page.locator(".brand").click();
  await page.keyboard.press("Control+Z");
  await expect(field).toHaveValue(DEFAULT_ACCENT);
  await page.keyboard.press("Control+Y");
  await expect(field).toHaveValue(GREEN);
});

test("a slider drag is one undo step", async ({ page }) => {
  await openStudio(page);
  const radius = page.getByRole("slider", { name: "Radius" });
  const max = String(await radius.getAttribute("aria-valuemax"));
  await radius.press("End");
  await expect(radius).toHaveAttribute("aria-valuenow", max);

  const box = await radius.boundingBox();
  if (!box) throw new Error("The radius slider has no box");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.9, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, y, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 4 });
  await page.mouse.up();
  await expect(radius).not.toHaveAttribute("aria-valuenow", max);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(radius).toHaveAttribute("aria-valuenow", max);
});

test("a slider follows the whole drag even with text selected nearby", async ({ page }) => {
  await openStudio(page);
  const radius = page.getByRole("slider", { name: "Radius" });
  await radius.scrollIntoViewIfNeeded();
  // A selection around the slider used to turn the drag into a drag of that text.
  await page.evaluate(() => {
    const panel = document.querySelector(".panel-scroll");
    if (panel) window.getSelection()?.selectAllChildren(panel);
  });

  const box = await radius.boundingBox();
  if (!box) throw new Error("The radius slider has no box");
  const y = box.y + box.height / 2;
  const min = Number(await radius.getAttribute("aria-valuemin"));
  const max = Number(await radius.getAttribute("aria-valuemax"));
  await page.mouse.move(box.x + 2, y);
  await page.mouse.down();
  const seen: number[] = [];
  for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
    await page.mouse.move(box.x + box.width * share, y, { steps: 3 });
    seen.push(Number(await radius.getAttribute("aria-valuenow")));
  }
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 3 });
  const back = Number(await radius.getAttribute("aria-valuenow"));
  await page.mouse.up();

  for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1] ?? min);
  expect(seen.at(-1)).toBe(max);
  expect(back).toBeLessThan(max);
  expect(back).toBeGreaterThan(min);
  expect(await page.evaluate(() => String(window.getSelection()))).toBe("");
});
