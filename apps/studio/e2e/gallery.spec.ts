import { SPECS } from "../../../packages/specs/src/index.ts";
import {
  channels,
  expect,
  openStudio,
  preview,
  SOLID_ACCENT,
  setSeed,
  styleIn,
  test,
} from "./fixtures.ts";

test("the gallery shows every component of the specs", async ({ page }) => {
  await openStudio(page);
  const view = preview(page);
  await expect(view.locator(".pv-card")).toHaveCount(SPECS.length);
  for (const spec of SPECS) {
    await expect(view.getByRole("region", { name: spec.title, exact: true })).toBeAttached();
  }
});

test("a toggle button in the preview flips aria-pressed", async ({ page }) => {
  await openStudio(page);
  const toggle = preview(page).getByRole("button", { name: "Bold" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("a link in the preview does not leave it", async ({ page }) => {
  await openStudio(page);
  const view = preview(page);
  await view.getByRole("link", { name: "New project" }).click();
  await expect(view.getByRole("heading", { name: "Button" })).toBeVisible();
});

test("the states matrix forces each state with the real component CSS", async ({ page }) => {
  await openStudio(page);
  const view = preview(page);
  const cell = (state: string) =>
    styleIn(view, `${SOLID_ACCENT}[data-bd-preview-state="${state}"]`, "background-color");
  const rest = await styleIn(view, SOLID_ACCENT, "background-color")();
  expect(await cell("hover")()).not.toBe(rest);
  expect(await cell("active")()).not.toBe(rest);
  expect(await cell("hover")()).not.toBe(await cell("active")());
  const ring = await styleIn(
    view,
    `${SOLID_ACCENT}[data-bd-preview-state="focus"]`,
    "outline-style",
  )();
  expect(ring).toBe("solid");
});

test("a new accent changes the real solid accent button", async ({ page }) => {
  await openStudio(page);
  const solid = styleIn(preview(page), SOLID_ACCENT, "background-color");
  const before = await solid();
  await setSeed(page, "#0a8f3c");
  await expect.poll(solid).not.toBe(before);
  const [r, g, b] = channels(await solid());
  expect(g).toBeGreaterThan(Math.max(r, b));
});
