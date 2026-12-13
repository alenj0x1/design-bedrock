import { expect, openStudio, preview, SOLID_ACCENT, test } from "./fixtures.ts";

test("self-hosted typeface picker loads web fonts inside the sandboxed preview without CSP errors", async ({
  page,
}) => {
  await openStudio(page);

  await page.getByRole("button", { name: "Typeface" }).click();
  const search = page.getByRole("combobox", { name: "Search typefaces" });
  await search.fill("Inter");
  await search.press("Enter");

  await expect(page.getByRole("button", { name: "Typeface" })).toContainText("Inter");

  const frame = preview(page);
  await expect
    .poll(async () =>
      frame
        .locator(SOLID_ACCENT)
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily),
    )
    .toContain("Inter");

  // Export dialog announces the web font and offers Google Fonts + Fontsource snippets.
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toContainText("Uses Inter");
  await dialog.getByRole("button", { name: "See code" }).click();
  await expect(dialog).toContainText("fonts.googleapis.com");
  await expect(dialog).toContainText("@fontsource");
});
