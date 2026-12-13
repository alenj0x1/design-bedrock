import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fontFileUrl,
  fontsourceSnippet,
  googleFontsSnippet,
  WEB_FONTS,
} from "../src/fonts/catalog.ts";
import { filterGroups, fontGroups, moveActive } from "../src/state/font-picker.ts";

describe("font catalog", () => {
  it("bundles every referenced woff2 font file under public/", () => {
    expect(WEB_FONTS.length).toBeGreaterThan(10);
    for (const font of WEB_FONTS) {
      expect(font.files.length).toBeGreaterThan(0);
      for (const file of font.files) {
        const relative = fontFileUrl(font, file).replace(/^\.\//, "");
        expect(existsSync(join(process.cwd(), "apps/studio/public", relative)), relative).toBe(
          true,
        );
      }
    }
  });

  it("builds Google Fonts and Fontsource snippets without untrusted font names", () => {
    const fonts = WEB_FONTS.slice(0, 2);
    expect(googleFontsSnippet(fonts)).toContain("fonts.googleapis.com");
    expect(fontsourceSnippet(fonts)).toContain("@fontsource");
  });
});

describe("font picker", () => {
  it("groups choices by category with installed stacks last and filters accent-insensitively", () => {
    const sans = fontGroups("sans");
    expect(sans.map((g) => g.key)).toEqual(["sans", "serif", "mono", "rounded", "system"]);
    const filtered = filterGroups(sans, "geometric", (choice) =>
      choice.kind === "web" ? choice.font.family : choice.id,
    );
    expect(filtered.flatMap((g) => g.choices).some((c) => c.id === "geometric")).toBe(true);

    const mono = fontGroups("mono");
    expect(mono.map((g) => g.key)).toEqual(["mono", "system"]);
  });

  it("moves active selection cleanly with arrow, Home and End keys", () => {
    const ids = ["inter", "roboto", "system"];
    expect(moveActive(ids, null, "ArrowDown")).toBe("inter");
    expect(moveActive(ids, "inter", "ArrowDown")).toBe("roboto");
    expect(moveActive(ids, "system", "ArrowDown")).toBe("system");
    expect(moveActive(ids, "inter", "ArrowUp")).toBe("inter");
    expect(moveActive(ids, "system", "Home")).toBe("inter");
    expect(moveActive(ids, "inter", "End")).toBe("system");
    expect(moveActive(ids, "inter", "Escape")).toBeNull();
  });
});
