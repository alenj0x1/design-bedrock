import {
  channels,
  DEFAULT_ACCENT,
  expect,
  hexField,
  openStudio,
  preview,
  SOLID_ACCENT,
  setSeed,
  styleIn,
  test,
  waitForPreview,
} from "./fixtures.ts";

const GREEN = "#0a8f3c";

test("a new accent color reaches the preview", async ({ page }) => {
  await openStudio(page);
  const solid = styleIn(preview(page), SOLID_ACCENT, "background-color");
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

test("undo and redo walk the history", async ({ page }) => {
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

  // Both buttons are there on a phone too, which may have no keyboard.
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(field).toHaveValue(GREEN);
  await expect(redo).toBeDisabled();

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

test("a reload right after an edit keeps the edit", async ({ page }) => {
  await openStudio(page);
  // The address holds the theme from before the edit until half a second after it.
  await expect(page).toHaveURL(/#t=/);
  await setSeed(page, GREEN);
  await page.reload();
  await waitForPreview(page);
  await expect(hexField(page)).toHaveValue(GREEN);
});

test("a link opened fresh wins over the copy saved in this browser", async ({ page, context }) => {
  await openStudio(page);
  await setSeed(page, GREEN);
  await page.getByRole("button", { name: "Share" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  const field = dialog.getByRole("textbox", { name: "Link to this theme" });
  await expect(field).toHaveValue(/#t=/);
  const link = await field.inputValue();
  await page.keyboard.press("Escape");
  await setSeed(page, "#c2410c");

  // This browser keeps the orange theme; the link opened in a new tab holds the green one.
  const opened = await context.newPage();
  await opened.goto(link);
  await waitForPreview(opened);
  await expect(hexField(opened)).toHaveValue(GREEN);
});
