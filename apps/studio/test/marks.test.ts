// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SPECS } from "@design-bedrock/specs";
import { CONTRAST_RULES } from "@design-bedrock/tokens";
import { beforeAll, describe, expect, it } from "vitest";
import { gallery } from "../src/preview/gallery.ts";
import { selectorFor, USES } from "../src/preview/marks.ts";
import { galleryView } from "../src/preview/view.ts";

// Under jsdom import.meta.url is not a file URL; Vitest runs from the repository root.
const cssFolder = join(process.cwd(), "packages/css/src");
const componentCss = readdirSync(cssFolder)
  .map((name) => readFileSync(join(cssFolder, name), "utf8"))
  .join("\n");
const previewCss = readFileSync(join(process.cwd(), "apps/studio/src/preview/preview.css"), "utf8");

describe("preview marks", () => {
  beforeAll(() => {
    document.body.replaceChildren(...galleryView(gallery(SPECS), "en", document));
  });

  it("names only pairs that a contrast rule checks", () => {
    for (const use of USES)
      for (const [fg, bg] of use.pairs) {
        const known = CONTRAST_RULES.some(
          (r) => r.foreground === fg && (bg === "*" || r.background === bg),
        );
        expect(known, `${use.selector}: ${fg} on ${bg}`).toBe(true);
      }
  });

  it("uses classes the components and the preview have", () => {
    for (const use of USES) {
      for (const name of use.selector.match(/\.bd-[a-z_-]+/g) ?? [])
        expect(componentCss, name).toContain(name);
      for (const name of use.selector.match(/\.pv-[a-z-]+/g) ?? [])
        expect(previewCss, name).toContain(name);
    }
  });

  it("finds at least one element of the gallery for every use", () => {
    for (const use of USES) {
      expect(document.querySelectorAll(use.selector).length, use.selector).toBeGreaterThan(0);
    }
  });

  it("marks the cell of a state, and nothing for an unknown pair", () => {
    const hover = document.querySelectorAll(
      selectorFor("color.accent.on-solid", "color.accent.solid-hover"),
    );
    expect(hover).toHaveLength(1);
    expect(hover[0]?.getAttribute("data-bd-preview-state")).toBe("hover");
    expect(hover[0]?.getAttribute("data-bd-tone")).toBe("accent");
    expect(selectorFor("color.focus-ring", "color.bg.surface")).toContain(
      '[data-bd-preview-state~="focus"]',
    );
    expect(selectorFor("color.focus-ring", "color.accent.solid")).toBe("");
    expect(selectorFor("color.nope", "color.bg.canvas")).toBe("");
    // Text on selected rows is not drawn in the preview: no labels are marked for it.
    expect(selectorFor("color.text.default", "color.bg.selected")).toBe("");
  });

  it("builds the gallery with every card and no HTML from data", () => {
    expect(document.querySelectorAll(".pv-card")).toHaveLength(SPECS.length);
    expect(document.querySelectorAll("script, style, [style*='url']")).toHaveLength(0);
    expect(document.querySelector('.pv-matrix [data-bd-preview-state="hover"]')).not.toBeNull();
    expect(document.querySelector(".pv-matrix")?.hasAttribute("inert")).toBe(true);
  });
});
