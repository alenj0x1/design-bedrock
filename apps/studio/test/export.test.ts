import { buildTheme, parseTheme, themeSchema } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import {
  byteLength,
  codeSnippets,
  cssFile,
  fileSlug,
  THEME_SCHEMA_URL,
  themeFile,
} from "../src/state/export.ts";
import { newDoc, setSeed } from "../src/state/theme-doc.ts";

describe("fileSlug", () => {
  it.each([
    ["Acme", "acme"],
    ["Café Sunlight 2", "cafe-sunlight-2"],
    ["  --Hello__World--  ", "hello-world"],
    ["../../etc/passwd", "etc-passwd"],
    ['a"b<c>d;e\\f', "a-b-c-d-e-f"],
    ["数字", "theme"],
    ["", "theme"],
    [`${"x".repeat(39)}-yyyy`, "x".repeat(39)],
  ])("%j → %j", (name, slug) => {
    expect(fileSlug(name)).toBe(slug);
    expect(fileSlug(name)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(fileSlug(name).length).toBeLessThanOrEqual(40);
  });
});

describe("themeFile", () => {
  it("names the published schema", () => {
    expect(themeSchema().$id).toBe(THEME_SCHEMA_URL);
  });

  it("writes the document with the official schema first, and stays a valid theme", () => {
    const doc = setSeed(newDoc("Acme"), "accent", "#7c3aed");
    const file = themeFile(doc);
    expect(file.name).toBe("acme.theme.json");
    const parsed = JSON.parse(file.text);
    expect(Object.keys(parsed)[0]).toBe("$schema");
    expect(parsed.$schema).toBe(THEME_SCHEMA_URL);
    expect(() => parseTheme(parsed)).not.toThrow();
  });

  it("replaces a hostile schema", () => {
    const file = themeFile({ ...newDoc("x"), $schema: "https://evil.example/s.json" });
    expect(file.text).not.toContain("evil.example");
    expect(JSON.parse(file.text).$schema).toBe(THEME_SCHEMA_URL);
  });
});

describe("other files", () => {
  it("hands out the built CSS and code that only names the slug", () => {
    const doc = newDoc('Evil"; rm -rf / #');
    expect(cssFile(buildTheme(doc)).text).toBe(buildTheme(doc).css);
    const { cli } = codeSnippets(doc);
    expect(cli).toBe("bedrock-tokens --theme evil-rm-rf.theme.json --out src/styles --strict");
  });

  it("counts bytes, not characters", () => {
    expect(byteLength("é")).toBe(2);
  });
});
