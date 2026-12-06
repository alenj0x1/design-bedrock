import { buildTheme, CONTRAST_RULES } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import { MESSAGES, parseNumber } from "../src/i18n/index.ts";
import { paletteName, placeName, tokenName } from "../src/i18n/names.ts";
import { nameParts } from "../src/state/inventory.ts";

const tokens = Object.keys(buildTheme({ name: "Test" }).json.tokens);
const ROLE_COLOR = /^color\.(accent|danger|warning|success|neutral)\.([\w-]+)$/;

describe.each(Object.entries(MESSAGES))("names in %s", (_lang, t) => {
  it("every color token has a dictionary name", () => {
    for (const path of tokens.filter((p) => p.startsWith("color."))) {
      const role = ROLE_COLOR.exec(path);
      const known = role ? role[2] && role[2] in t.slots : path.slice(6) in t.colorNames;
      expect(known, path).toBe(true);
    }
  });

  it("every word of the other tokens is translated, except numbers", () => {
    for (const path of tokens.filter((p) => !p.startsWith("color.") && !p.startsWith("palette."))) {
      for (const part of nameParts(path)) {
        if (/^\d+$/.test(part)) continue;
        expect(part in t.parts, `${path}: ${part}`).toBe(true);
      }
    }
  });

  it("every contrast background has a place name", () => {
    for (const path of new Set(CONTRAST_RULES.map((r) => r.background))) {
      const role = ROLE_COLOR.exec(path);
      const known = role ? role[2] && role[2] in t.slotPlaces : path.slice(6) in t.places;
      expect(known, path).toBe(true);
      expect(placeName(path, t)).not.toMatch(/\./);
    }
  });

  it("names never show a raw path", () => {
    for (const path of tokens) expect(tokenName(path, t), path).not.toMatch(/\./);
    expect(paletteName("accent", t)).toBe(
      t.roleWords.accent.charAt(0).toLocaleUpperCase() + t.roleWords.accent.slice(1),
    );
  });
});

describe("parseNumber", () => {
  it("reads a period or a comma and refuses everything else", () => {
    expect(parseNumber("12")).toBe(12);
    expect(parseNumber(" 1,5 ")).toBe(1.5);
    expect(parseNumber(".5")).toBe(0.5);
    expect(parseNumber("-4")).toBe(-4);
    for (const text of ["", "  ", "abc", "0x10", "1e3", "0b1", "1.2.3", "12px"])
      expect(parseNumber(text), text).toBeNull();
  });
});
