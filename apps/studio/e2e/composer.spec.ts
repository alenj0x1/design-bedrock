import { expect, openStudio, preview, test, waitForPreview } from "./fixtures.ts";

test("Screens composer edits the live screen, exports files, and round-trips through links", async ({
  page,
  context,
}) => {
  await openStudio(page);

  await page.getByRole("tab", { name: "Screens" }).click();
  const frame = preview(page);
  await expect(frame.locator(".pv-screen")).toBeVisible();
  await expect(frame.getByRole("button", { name: "Sign in" })).toBeVisible();

  // Switch starter screen to Dashboard.
  await page.getByTitle("Replaces the screen; Undo brings it back").selectOption("dashboard");
  await expect(frame.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // Select a child in the outline and change text in the inspector.
  const tree = page.getByRole("tree", { name: "Screen outline" });
  await tree.getByRole("treeitem", { name: "New project", exact: true }).click();
  const textBox = page.getByRole("textbox", { name: "Text", exact: true });
  await textBox.fill("Create workspace");
  await textBox.blur();
  await expect(frame.getByRole("button", { name: "Create workspace" })).toBeVisible();

  // Undo reverts back to New project.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(frame.getByRole("button", { name: "New project" })).toBeVisible();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(frame.getByRole("button", { name: "Create workspace" })).toBeVisible();

  // Export screen modal shows Document, HTML, React and For agents tabs.
  await page.getByRole("button", { name: "Export screen" }).click();
  const screenDialog = page.getByRole("dialog", { name: "Export screen" });
  await expect(screenDialog.locator("pre.code")).toContainText("document.v1.schema.json");
  await screenDialog.getByRole("radio", { name: "HTML" }).click();
  await expect(screenDialog.locator("pre.code")).toContainText("Create workspace");
  await screenDialog.getByRole("radio", { name: "React" }).click();
  await expect(screenDialog.locator("pre.code")).toContainText("@design-bedrock/react");
  await screenDialog.getByRole("radio", { name: "For agents" }).click();
  await expect(screenDialog.locator("pre.code")).toContainText("parseDocument");
  await screenDialog.getByRole("button", { name: "Close" }).click();

  // Share link carries format 2 (#t=2...) and reopens on Screens with edits intact.
  await page.getByRole("button", { name: "Share" }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export" });
  const linkInput = exportDialog.getByRole("textbox", {
    name: "Link to this theme and screen",
  });
  await expect(linkInput).toHaveValue(/#t=2\./);
  const href = await linkInput.inputValue();

  const opened = await context.newPage();
  await opened.goto(href);
  await waitForPreview(opened);
  await expect(preview(opened).getByRole("button", { name: "Create workspace" })).toBeVisible();
});
