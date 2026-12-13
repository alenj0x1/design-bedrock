import { readFile } from "node:fs/promises";
import {
  DEFAULT_ACCENT,
  expect,
  hexField,
  openStudio,
  preview,
  setSeed,
  styleIn,
  test,
  waitForPreview,
} from "./fixtures.ts";

const SCHEMA = "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json";

test("every Export tab shows its content", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Passes the strict contrast build");
  const tabs = dialog.getByRole("radiogroup", { name: "Format" });
  const code = dialog.locator("pre.code");

  await expect(tabs.getByRole("radio", { name: "Theme file" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(dialog).toContainText("untitled.theme.json");
  await expect(code).toContainText(`"$schema": "${SCHEMA}"`);

  await tabs.getByRole("radio", { name: "CSS" }).click();
  await expect(dialog).toContainText("tokens.css");
  await expect(code).toContainText("@layer bedrock.tokens");
  await expect(code).toContainText("--bd-color-accent-solid:");

  await tabs.getByRole("radio", { name: "Code" }).click();
  await expect(code.first()).toContainText(
    "bedrock-tokens --theme untitled.theme.json --out src/styles --strict",
  );
  await expect(code.nth(1)).toContainText('@import "./styles/tokens.css";');

  await tabs.getByRole("radio", { name: "Link" }).click();
  await expect(dialog.getByRole("textbox", { name: "Link to this theme" })).toHaveValue(/#t=/);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("Download saves the theme file under the theme's name", async ({ page }) => {
  await openStudio(page);
  const name = page.getByRole("textbox", { name: "Theme name" });
  await name.fill("Ocean Café");
  await name.press("Tab");
  await setSeed(page, "#0a8f3c");

  await page.getByRole("button", { name: "Export" }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Download" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("ocean-cafe.theme.json");

  const theme = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(theme.$schema).toBe(SCHEMA);
  expect(theme.name).toBe("Ocean Café");
  expect(JSON.stringify(theme)).toContain("#0a8f3c");
});

test.describe("a shared link", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("opens the same theme in another browser", async ({ page, browser, browserName }) => {
    test.skip(browserName !== "chromium", "Reading the clipboard needs Chromium's permissions");
    await openStudio(page);
    await page.getByRole("textbox", { name: "Theme name" }).fill("Shared");
    const read = styleIn(preview(page), ".pv-btn.pv-solid", "background-color");
    const before = await read();
    await setSeed(page, "#0a8f3c");
    await expect.poll(read).not.toBe(before);
    const solid = await read();

    await page.getByRole("button", { name: "Share" }).click();
    const dialog = page.getByRole("dialog", { name: "Export" });
    const field = dialog.getByRole("textbox", { name: "Link to this theme" });
    await expect(field).toHaveValue(/#t=/);
    await dialog.getByRole("button", { name: "Copy link" }).click();
    await expect(dialog.getByRole("button", { name: "Copied" })).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    await expect(field).toHaveValue(link);

    // A new context has none of this browser's saved state: only the link carries the theme.
    const other = await browser.newContext({ locale: "en-US", colorScheme: "light" });
    try {
      const opened = await other.newPage();
      await opened.goto(link);
      await waitForPreview(opened);
      await expect(opened.getByRole("textbox", { name: "Theme name" })).toHaveValue("Shared");
      await expect(hexField(opened)).toHaveValue("#0a8f3c");
      await expect
        .poll(styleIn(preview(opened), ".pv-btn.pv-solid", "background-color"))
        .toBe(solid);
    } finally {
      await other.close();
    }
  });
});

test("a damaged link keeps the theme and says why", async ({ page }) => {
  await openStudio(page, "./#t=1.not-a-theme");
  await expect(page.getByRole("alert")).toContainText("The theme in the link could not be opened");
  await expect(hexField(page)).toHaveValue(DEFAULT_ACCENT);
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("alert")).toBeHidden();
});
