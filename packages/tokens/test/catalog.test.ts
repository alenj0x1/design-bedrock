import { describe, expect, it } from "vitest";
import { buildTheme } from "../src/build.ts";
import { type CatalogEntry, formatCatalog, tokenCatalog } from "../src/catalog.ts";
import type { TokensJson } from "../src/json.ts";

const json: TokensJson = {
  name: "Test",
  tokens: {
    "space.10": { type: "dimension", css: "--bd-space-10", value: "2.5rem" },
    "space.2": {
      type: "dimension",
      css: "--bd-space-2",
      value: "0.5rem",
      alias: "space.1",
      description: "Gap between an icon and its label.",
    },
    "color.text.default": {
      type: "color",
      css: "--bd-color-text-default",
      light: "#1f1f1f",
      dark: "#ededed",
      description: "Body text.",
    },
    "font.family.sans": {
      type: "fontFamily",
      css: "--bd-font-family-sans",
      value: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    },
  },
  components: {},
  behavior: {},
};

describe("tokenCatalog", () => {
  it("lists every token sorted by path, with its values", () => {
    expect(tokenCatalog(json)).toEqual([
      {
        path: "color.text.default",
        css: "--bd-color-text-default",
        type: "color",
        light: "#1f1f1f",
        dark: "#ededed",
        description: "Body text.",
      },
      {
        path: "font.family.sans",
        css: "--bd-font-family-sans",
        type: "fontFamily",
        value: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      },
      {
        path: "space.2",
        css: "--bd-space-2",
        type: "dimension",
        value: "0.5rem",
        description: "Gap between an icon and its label.",
      },
      { path: "space.10", css: "--bd-space-10", type: "dimension", value: "2.5rem" },
    ]);
  });

  it("covers every token of a build", () => {
    const { json: built } = buildTheme();
    const entries = tokenCatalog(built);
    expect(entries.map((e) => e.path).sort()).toEqual(Object.keys(built.tokens).sort());
    for (const entry of entries) {
      expect(entry.value !== undefined).toBe(entry.light === undefined && entry.dark === undefined);
    }
  });
});

describe("formatCatalog", () => {
  const entries = tokenCatalog(json);

  it("aligns the columns and cuts long values", () => {
    expect(formatCatalog(entries)).toBe(
      [
        "Variable                 Type        Value (light / dark)                      Description",
        "--bd-color-text-default  color       #1f1f1f / #ededed                         Body text.",
        '--bd-font-family-sans    fontFamily  system-ui, -apple-system, "Segoe UI", R…',
        "--bd-space-2             dimension   0.5rem                                    Gap between an icon…",
        "--bd-space-10            dimension   2.5rem",
      ].join("\n"),
    );
  });

  it("cuts descriptions to the width and leaves them out when there is no room", () => {
    const lines = formatCatalog(entries, { width: 95 }).split("\n");
    expect(lines.every((line) => [...line].length <= 95)).toBe(true);
    expect(lines[3]).toMatch(/Gap between an…$/);
    expect(formatCatalog(entries, { width: 70 })).not.toContain("Description");
    expect(formatCatalog(entries, { width: Number.POSITIVE_INFINITY })).toContain(
      "Gap between an icon and its label.",
    );
  });

  it("filters by a path prefix, by whole names", () => {
    const shown = (prefix: string) =>
      formatCatalog(entries, { prefix })
        .split("\n")
        .slice(1)
        .map((line) => line.split(" ")[0]);
    expect(shown("space")).toEqual(["--bd-space-2", "--bd-space-10"]);
    expect(shown("space.")).toEqual(["--bd-space-2", "--bd-space-10"]);
    expect(shown("space.2")).toEqual(["--bd-space-2"]);
    expect(shown("spa")).toEqual([]);
    expect(formatCatalog(entries, { prefix: "nothing" })).toBe("");
  });

  it("names the value column for shared tokens only", () => {
    expect(formatCatalog(entries, { prefix: "space" }).split("\n")[0]).toMatch(/ Value {2,}/);
  });

  it("does not pass control characters to the terminal", () => {
    const esc = String.fromCharCode(27);
    const rlo = String.fromCharCode(0x202e);
    const unsafe: CatalogEntry = {
      path: "a",
      css: "--bd-a",
      type: "number",
      value: "1",
      description: `x${esc}[2J${rlo}y`,
    };
    const text = formatCatalog([unsafe]);
    expect(text).toContain("x?[2J?y");
    expect(text).not.toContain(esc);
    expect(text).not.toContain(rlo);
  });
});
