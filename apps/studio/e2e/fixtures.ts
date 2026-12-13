import { test as base, expect, type FrameLocator, type Locator, type Page } from "@playwright/test";

export { expect };

export const DEFAULT_ACCENT = "#3b6fd4";

/** A real solid accent button in the preview; the first one is the gallery's resting state. */
export const SOLID_ACCENT = '.bd-button[data-bd-variant="solid"][data-bd-tone="accent"]';

/**
 * Every test fails on a console error, an uncaught error or a Content Security Policy violation in
 * the Studio or in its preview frames, unless it sets `allowPageErrors`.
 */
export const test = base.extend<{ allowPageErrors: boolean; pageErrors: string[] }>({
  allowPageErrors: [false, { option: true }],
  pageErrors: [
    async ({ page, allowPageErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      page.on("pageerror", (error) => errors.push(`uncaught: ${error.message}`));
      // Injected by the browser, outside the page's policy; it runs in every frame.
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (event) => {
          console.error(`CSP violation: ${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      await use(errors);
      if (!allowPageErrors) expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** The preview frame of the theme. In Both mode there are two: light first, then dark. */
export function preview(page: Page, mode: "light" | "dark" = "light"): FrameLocator {
  const frames = page.locator("#view-panel-components iframe");
  return (mode === "dark" ? frames.nth(1) : frames.first()).contentFrame();
}

/** Opens the Studio and waits until every preview frame shows the theme. */
export async function openStudio(page: Page, path = "./"): Promise<void> {
  await page.goto(path);
  await waitForPreview(page);
}

/** A frame keeps the "loading" class until it confirms that it applied the newest theme. */
export async function waitForPreview(page: Page): Promise<void> {
  const frames = page.locator(".panes:not([hidden]) iframe");
  await expect(frames.first()).toBeAttached();
  await expect(page.locator(".panes:not([hidden]) iframe.loading")).toHaveCount(0);
}

export function hexField(page: Page, role = "Accent"): Locator {
  return page.getByRole("textbox", { name: `Hex value of ${role}` });
}

/** Types a seed color the way a person does: in the hex field, then Enter. */
export async function setSeed(page: Page, hex: string, role = "Accent"): Promise<void> {
  const field = hexField(page, role);
  await field.fill(hex);
  await field.press("Enter");
  await expect(field).toHaveValue(hex);
}

/**
 * A computed style of the first element that matches, read inside a preview frame once its
 * transitions have finished: the preview animates color changes.
 */
export function styleIn(frame: FrameLocator, selector: string, property: string) {
  return () =>
    frame
      .locator(selector)
      .first()
      .evaluate(async (element, name) => {
        await Promise.all(element.getAnimations().map((a) => a.finished.catch(() => null)));
        return getComputedStyle(element).getPropertyValue(name);
      }, property);
}

/** Red, green and blue of a computed `rgb()` color. */
export function channels(color: string): [number, number, number] {
  const match = color.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  if (!match) throw new Error(`Not an rgb() color: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Opens a preview view tab: Components, Tokens or Contrast. */
export async function openView(page: Page, name: "Components" | "Tokens" | "Contrast") {
  const tab = page.getByRole("tablist", { name: "Preview" }).getByRole("tab", { name });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

/** Searches the open view. On a phone the field opens from a button over the tabs. */
export async function search(page: Page, label: string, text: string): Promise<Locator> {
  const button = page.getByRole("button", { name: label });
  if (await button.isVisible()) await button.click();
  const field = page.getByRole("searchbox", { name: label });
  await field.fill(text);
  return field;
}
