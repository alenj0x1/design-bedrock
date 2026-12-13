import { expect, openStudio, preview, test, waitForPreview } from "./fixtures.ts";

test("switching to Spanish changes the Studio and the preview", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Language: Español" }).click();

  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("button", { name: "Exportar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Componentes" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Valor hex de Acento" })).toBeAttached();
  await expect(page.locator(".statusbar")).toContainText(/Pasan las \d+ revisiones de contraste/);
  await expect(page.locator('iframe[title="Vista previa del tema"]')).toBeVisible();

  const view = preview(page);
  await expect(view.getByRole("heading", { name: "Botón" })).toBeVisible();
  await expect(view.getByRole("heading", { name: "Acciones" })).toBeVisible();
  await expect(view.locator(".pv-colhead").first()).toHaveText("Normal");
  await expect(view.getByRole("button", { name: "Negrita" })).toBeVisible();
  const buttons = view.getByRole("region", { name: "Botón" });
  await expect(buttons.getByRole("button", { name: "Cerrar" })).toBeVisible();

  // The choice is kept. The address follows half a second after a change, and a reload opens
  // what the address says, so the test waits for it.
  await expect(page).toHaveURL(/&l=es/);
  await page.reload();
  await waitForPreview(page);
  await expect(page.getByRole("button", { name: "Idioma: English" })).toBeVisible();
});

test.describe("with a Spanish browser", () => {
  test.use({ locale: "es-419" });

  test("opens in Spanish", async ({ page }) => {
    await openStudio(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("button", { name: "Exportar" })).toBeVisible();
    await expect(preview(page).getByRole("heading", { name: "Ícono" })).toBeVisible();
  });
});
