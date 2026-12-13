import { expect, openStudio, openView, preview, search, test } from "./fixtures.ts";

test("the Tokens view finds a token by its CSS variable", async ({ page }) => {
  await openStudio(page);
  await openView(page, "Tokens");
  const view = page.getByRole("tabpanel", { name: "Tokens" });
  await expect(view.getByRole("heading", { name: "Palettes" })).toBeVisible();

  await search(page, "Search tokens", "--bd-color-accent-solid-hover");
  await expect(view.locator("code", { hasText: /^--bd-color-accent-solid-hover$/ })).toBeVisible();
  await expect(view.getByRole("heading", { name: "Palettes" })).toBeHidden();
  await expect(view.locator(".trow")).toHaveCount(1);

  await search(page, "Search tokens", "no-such-token");
  await expect(view.getByText("Nothing matches “no-such-token”")).toBeVisible();
  await view.getByRole("button", { name: "Clear search" }).click();
  await expect(view.getByRole("heading", { name: "Palettes" })).toBeVisible();
});

test("the Contrast view lists the pairs and filters the failing ones", async ({ page }) => {
  await openStudio(page);
  await openView(page, "Contrast");
  const view = page.getByRole("tabpanel", { name: "Contrast" });
  const filter = view.getByRole("radiogroup", { name: "Show" });

  // With no problems the view opens on every pair.
  await expect(filter.getByRole("radio", { name: /^All/ })).toHaveAttribute("aria-checked", "true");
  await expect(view.getByRole("region", { name: "Main text" })).toBeVisible();
  expect(await view.locator(".trow").count()).toBeGreaterThan(10);
  await expect(view.locator(".ratio-bad")).toHaveCount(0);

  await filter.getByRole("radio", { name: /^Problems/ }).click();
  await expect(view.getByText("No contrast issues")).toBeVisible();
  await view.getByRole("button", { name: "See all" }).click();
  await expect(view.getByRole("region", { name: "Main text" })).toBeVisible();

  await search(page, "Search pairs", "accent.text");
  await expect(view.getByRole("region")).toHaveCount(1);
  await expect(view.getByRole("region", { name: "Accent text" })).toBeVisible();
});

test("a failing pair is shown, marked in the preview and fixed", async ({ page }) => {
  await openStudio(page);

  // Main text on gray 200 is far below 7:1 on the light page.
  await openView(page, "Tokens");
  const field = await search(page, "Search tokens", "--bd-color-text-default");
  const tokens = page.getByRole("tabpanel", { name: "Tokens" });
  await tokens.getByRole("button", { name: "Choose a step for Main text in Light" }).click();
  await tokens.getByRole("option", { name: /^Step 200\b/ }).click();
  await expect(tokens.getByRole("button", { name: "Reset Main text" })).toBeVisible();
  // Escape clears the search; on a phone it also gives the tabs back.
  await field.press("Escape");
  await expect(tokens.getByRole("heading", { name: "Palettes" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Tokens" })).toBeVisible();

  const contrastTab = page.getByRole("tab", { name: /^Contrast/ });
  await expect(contrastTab.locator(".count")).toHaveText(/^[1-9]\d*$/);
  await expect(page.locator(".statusbar")).toContainText(/\d+ of \d+ contrast checks fail/);

  // The Export dialog warns, and Review leads to the problems.
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toContainText(/contrast problems?, the strict build will fail/);
  await dialog.getByRole("button", { name: "Review" }).click();
  await expect(dialog).toBeHidden();

  const view = page.getByRole("tabpanel", { name: "Contrast" });
  const filter = view.getByRole("radiogroup", { name: "Show" });
  await expect(filter.getByRole("radio", { name: /^Problems/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(view.locator(".ratio-bad").first()).toBeVisible();

  // Show switches to the preview and marks the pair there.
  await view
    .getByRole("button", { name: /^Show Main text on .+ in the preview$/ })
    .first()
    .click();
  await expect(page.getByRole("tab", { name: "Components" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("status").filter({ hasText: "Main text" })).toBeVisible();
  await expect(preview(page).locator(".pv-mark").first()).toBeAttached();
  await page.getByRole("button", { name: "Clear the mark" }).click();
  await expect(preview(page).locator(".pv-mark")).toHaveCount(0);

  // A fix was checked by a real build, and one step fixes every pair of the token.
  await openView(page, "Contrast");
  const fixes = view.getByRole("button", { name: /^Main text: use step \d+ in light$/ });
  await expect(fixes).toHaveCount(1);
  await fixes.click();
  await expect(view.getByText("No contrast issues")).toBeVisible();
  await expect(contrastTab.locator(".count")).toHaveCount(0);
  await expect(page.locator(".statusbar")).toContainText(/All \d+ contrast checks pass/);
});

test("the preview shows again after changing the mode from another view", async ({ page }) => {
  await openStudio(page);
  const frames = page.locator("iframe.frame");
  for (const [view, mode] of [
    ["Tokens", "Both"],
    ["Contrast", "Dark"],
    ["Tokens", "Light"],
    ["Contrast", "Both"],
  ] as const) {
    await openView(page, view);
    await page.getByRole("radio", { name: mode }).click();
    await openView(page, "Components");
    await expect(frames).toHaveCount(mode === "Both" ? 2 : 1);
    for (const frame of await frames.all()) {
      await expect(frame).toBeVisible();
      // A fade that starts while this view is hidden can stay frozen at its first frame.
      expect(await frame.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe(
        "0s",
      );
      await expect
        .poll(() => frame.evaluate((element) => getComputedStyle(element).opacity))
        .toBe("1");
    }
  }
});
