import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, openStudio, preview, test } from "./fixtures.ts";

test("loads with its policy and renders the preview cards", async ({ page }) => {
  await openStudio(page);
  await expect(page).toHaveTitle("design-bedrock Studio");

  // The policy is in the built page, and the preview frame is sandboxed without its own origin.
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute("content", /default-src 'none'/);
  const frame = page.locator('iframe[title="Preview of the theme"]');
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  const origin = await preview(page)
    .locator("body")
    .evaluate(() => window.origin);
  expect(origin).toBe("null");

  const view = preview(page);
  await expect(view.getByRole("heading", { name: "Button" })).toBeVisible();
  await expect(view.getByRole("heading", { name: "Text field" })).toBeVisible();
  await expect(view.getByRole("button", { name: "Save", exact: true }).first()).toBeVisible();
  await expect(view.getByRole("textbox", { name: "Project name" }).first()).toBeVisible();

  await expect(page.locator(".statusbar")).toContainText(/All \d+ contrast checks pass/);
});

test.describe("inside a frame", () => {
  test.use({ allowPageErrors: true });

  let framer: Server;
  let framerURL = "";
  test.beforeAll(async ({ baseURL }) => {
    // Another site, on another port, that frames the Studio.
    const page = `<!doctype html><title>Framer</title><iframe src="${baseURL}/" title="Studio"></iframe>`;
    framer = createServer((_request, response) => {
      response.writeHead(200, { "Content-Type": "text/html" });
      response.end(page);
    });
    await new Promise<void>((resolve) => framer.listen(0, "127.0.0.1", resolve));
    framerURL = `http://127.0.0.1:${(framer.address() as AddressInfo).port}/`;
  });
  test.afterAll(() => new Promise<void>((resolve) => framer.close(() => resolve())));

  test("refuses to run", async ({ page, baseURL, pageErrors }) => {
    await page.goto(framerURL);
    const studio = page.frame({ url: `${baseURL}/` });
    expect(studio).not.toBeNull();
    if (!studio) return;

    // The load event comes after module scripts have run: by then the Studio has stopped.
    await studio.waitForLoadState("load");
    expect(await studio.locator("#root").innerHTML()).toBe("");
    expect(pageErrors.join("\n")).toContain("The Studio does not run inside a frame");
  });
});
