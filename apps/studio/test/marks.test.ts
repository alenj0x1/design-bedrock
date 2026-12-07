import { readFileSync } from "node:fs";
import { CONTRAST_RULES } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import { selectorFor, USES } from "../src/preview/marks.ts";

const html = readFileSync(new URL("../preview.html", import.meta.url), "utf8");

describe("preview marks", () => {
  it("names only pairs that a contrast rule checks", () => {
    for (const use of USES)
      for (const [fg, bg] of use.pairs) {
        const known = CONTRAST_RULES.some(
          (r) => r.foreground === fg && (bg === "*" || r.background === bg),
        );
        expect(known, `${use.selector}: ${fg} on ${bg}`).toBe(true);
      }
  });

  it("uses classes the preview has", () => {
    for (const use of USES)
      for (const name of use.selector.match(/\.pv-[a-z-]+/g) ?? [])
        expect(html, name).toContain(name.slice(1));
  });

  it("finds the elements of a pair, and nothing for an unknown one", () => {
    expect(selectorFor("color.accent.on-solid", "color.accent.solid-hover")).toBe(
      ".pv-solid.hover",
    );
    expect(selectorFor("color.focus-ring", "color.bg.surface")).toContain(".pv-btn.focus");
    expect(selectorFor("color.focus-ring", "color.accent.solid")).toBe("");
    expect(selectorFor("color.nope", "color.bg.canvas")).toBe("");
    // Text on selected rows is not drawn in the preview: no labels are marked for it.
    expect(selectorFor("color.text.default", "color.bg.selected")).toBe("");
  });
});
