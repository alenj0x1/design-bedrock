import {
  buildTheme,
  COMPONENT_CONTRAST_RULES,
  CONTRAST_RULES,
  type ContrastResult,
} from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import {
  aliasStep,
  contrastGroups,
  displayValue,
  editableNumber,
  groupOf,
  isChanged,
  isTextPair,
  nameParts,
  overrideFor,
  palettes,
  stepContrast,
  TOKEN_GROUPS,
  type TokenJson,
  tokenRows,
  truncateRatio,
} from "../src/state/inventory.ts";
import { newDoc, setToken } from "../src/state/theme-doc.ts";

const base = newDoc("Test");
const build = buildTheme(base);

describe("token rows", () => {
  it("lists every token once, each in a known group", () => {
    const rows = tokenRows(build, base);
    expect(rows).toHaveLength(Object.keys(build.json.tokens).length);
    for (const row of rows) expect(TOKEN_GROUPS).toContain(row.group);
    expect(rows.some((row) => row.changed)).toBe(false);
  });

  it("groups by the first segment and drops the segment the group names", () => {
    expect(groupOf("size.control.md")).toBe("controls");
    expect(groupOf("z-index.modal")).toBe("layers");
    expect(nameParts("space.4")).toEqual(["4"]);
    expect(nameParts("control.md.padding-x")).toEqual(["control", "md", "padding-x"]);
  });

  it("marks a color changed when either mode overrides it", () => {
    const dark = setToken(base, "color.text.default", "{palette.gray.200}", "dark");
    expect(isChanged(dark, "color.text.default")).toBe(true);
    expect(isChanged(dark, "color.text.secondary")).toBe(false);
    const radius = setToken(base, "radius.md", { value: 12, unit: "px" });
    expect(isChanged(radius, "radius.md")).toBe(true);
  });
});

describe("palettes", () => {
  it("lists each family with its steps in numeric order", () => {
    const families = palettes(build);
    expect(families.map((f) => f.name)).toContain("gray");
    for (const family of families) {
      const steps = family.steps.map((s) => Number(s.step));
      expect(steps).toEqual([...steps].sort((a, b) => a - b));
      for (const step of family.steps) expect(step.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("reads the step a mode color points to", () => {
    const token = build.json.tokens["color.text.default"] as TokenJson;
    expect(aliasStep(token, "light")).toMatchObject({ family: "gray" });
    expect(aliasStep(build.json.tokens["radius.md"] as TokenJson, "light")).toBeNull();
    expect(aliasStep(build.json.tokens["color.bg.scrim"] as TokenJson, "light")).toBeNull();
  });
});

describe("contrast groups", () => {
  const groups = contrastGroups(build.contrast);
  const pairs = groups.flatMap((g) => g.pairs);

  it("joins both modes of every rule into one pair", () => {
    expect(pairs).toHaveLength(CONTRAST_RULES.length + COMPONENT_CONTRAST_RULES.length);
    expect(pairs.length * 2).toBe(build.contrast.length);
    for (const pair of pairs) {
      expect(pair.light).toBeGreaterThan(1);
      expect(pair.dark).toBeGreaterThan(1);
    }
  });

  it("keeps each foreground in one group", () => {
    const foregrounds = groups.map((g) => g.foreground);
    expect(new Set(foregrounds).size).toBe(foregrounds.length);
    for (const group of groups)
      for (const pair of group.pairs) expect(pair.foreground).toBe(group.foreground);
  });

  it("fails a pair when one mode fails", () => {
    const results: ContrastResult[] = [
      { foreground: "a", background: "b", mode: "light", ratio: 5, minimum: 4.5, pass: true },
      { foreground: "a", background: "b", mode: "dark", ratio: 4.4, minimum: 4.5, pass: false },
    ];
    const [group] = contrastGroups(results);
    expect(group?.pairs[0]).toMatchObject({ light: 5, dark: 4.4, pass: false });
  });

  it("cuts ratios without rounding up", () => {
    expect(truncateRatio(4.49)).toBe(4.4);
    expect(truncateRatio(4.5)).toBe(4.5);
    expect(truncateRatio(7)).toBe(7);
    expect(truncateRatio(21)).toBe(21);
    expect(isTextPair(4.5)).toBe(true);
    expect(isTextPair(3)).toBe(false);
  });
});

describe("values", () => {
  const token = (type: string, value: string) => ({ type, value }) as TokenJson;

  it("shows dimensions in px and durations in ms", () => {
    expect(displayValue(token("dimension", "0.5rem"))).toBe("8 px");
    expect(displayValue(token("dimension", "1.5px"))).toBe("1.5 px");
    expect(displayValue(token("duration", "200ms"))).toBe("200 ms");
    expect(displayValue(token("cubicBezier", "cubic-bezier(0.2, 0, 0, 1)"))).toBe("0.2, 0, 0, 1");
    expect(displayValue(token("fontFamily", '"Inter", system-ui, sans-serif'))).toBe("Inter");
  });

  it("edits numbers in the unit it shows", () => {
    expect(editableNumber(token("dimension", "0.75rem"))).toBe(12);
    expect(editableNumber(token("duration", "0.2s"))).toBe(200);
    expect(editableNumber(token("number", "0.4"))).toBe(0.4);
    expect(editableNumber(token("fontFamily", "Inter"))).toBeNull();
    expect(overrideFor("dimension", 12)).toEqual({ value: 12, unit: "px" });
    expect(overrideFor("duration", 120)).toEqual({ value: 120, unit: "ms" });
    expect(overrideFor("number", 0.5)).toBe(0.5);
  });

  it("every editable token in the build gives a number", () => {
    for (const [path, t] of Object.entries(build.json.tokens)) {
      if (t.type === "dimension" || t.type === "duration")
        expect(editableNumber(t), path).not.toBeNull();
    }
  });
});

describe("step contrast", () => {
  it("matches the build for the step a token already uses", () => {
    for (const mode of ["light", "dark"] as const) {
      const token = build.json.tokens["color.text.default"] as TokenJson & {
        light: string;
        dark: string;
      };
      const result = stepContrast(build, "color.text.default", mode, token[mode]);
      const rule = CONTRAST_RULES.find((r) => r.foreground === "color.text.default");
      const built = build.contrast.find(
        (r) =>
          r.foreground === rule?.foreground && r.background === rule?.background && r.mode === mode,
      );
      expect(result?.minimum).toBe(rule?.minimum);
      expect(result?.ratio).toBeCloseTo(built?.ratio ?? 0, 2);
    }
  });

  it("uses a rule where the token is the background when none names it as foreground", () => {
    const rule = CONTRAST_RULES.find(
      (r) => !CONTRAST_RULES.some((other) => other.foreground === r.background),
    );
    expect(rule).toBeDefined();
    const path = rule?.background ?? "";
    expect(stepContrast(build, path, "light", "#ffffff")?.minimum).toBe(rule?.minimum);
  });

  it("refuses a candidate that is not a color, and tokens no rule names", () => {
    expect(stepContrast(build, "color.text.default", "light", "red")).toBeNull();
    expect(stepContrast(build, "radius.md", "light", "#000000")).toBeNull();
  });
});
