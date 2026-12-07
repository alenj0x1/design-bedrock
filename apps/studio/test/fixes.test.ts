import { buildTheme, CONTRAST_RULES } from "@design-bedrock/tokens";
import { describe, expect, it } from "vitest";
import { applyFix, findFix } from "../src/state/fixes.ts";
import { newDoc, setToken } from "../src/state/theme-doc.ts";

const base = newDoc("Test");
const rule = (foreground: string, background: string) => {
  const found = CONTRAST_RULES.find(
    (r) => r.foreground === foreground && r.background === background,
  );
  if (!found) throw new Error(`no rule ${foreground} on ${background}`);
  return found;
};
const failing = (doc: ReturnType<typeof newDoc>) => buildTheme(doc).contrast.filter((r) => !r.pass);

describe("findFix", () => {
  it("moves the token the person changed to the nearest step that passes everything", () => {
    const doc = setToken(base, "color.text.default", "{palette.gray.300}", "light");
    const build = buildTheme(doc);
    const fix = findFix(doc, build, rule("color.text.default", "color.bg.canvas"), "light");
    expect(fix).toMatchObject({ token: "color.text.default", mode: "light", family: "gray" });
    expect(fix?.ratio).toBeGreaterThanOrEqual(7);
    const fixed = applyFix(doc, fix as NonNullable<typeof fix>);
    expect(failing(fixed)).toEqual([]);
  });

  it("fixes a background the person changed rather than the text on it", () => {
    const doc = setToken(base, "color.accent.solid-hover", "{palette.accent.300}", "light");
    const build = buildTheme(doc);
    const problems = failing(doc);
    expect(problems.length).toBeGreaterThan(0);
    for (const problem of problems) {
      const fix = findFix(doc, build, problem, problem.mode);
      expect(fix?.token, `${problem.foreground} on ${problem.background}`).toBe(
        "color.accent.solid-hover",
      );
    }
  });

  it("never offers a fix that makes another pair fail", () => {
    const doc = setToken(base, "color.text.secondary", "{palette.gray.400}", "dark");
    const build = buildTheme(doc);
    const before = new Set(failing(doc).map((r) => `${r.foreground}|${r.background}|${r.mode}`));
    for (const problem of failing(doc)) {
      const fix = findFix(doc, build, problem, problem.mode);
      if (!fix) continue;
      for (const r of failing(applyFix(doc, fix)))
        expect(before.has(`${r.foreground}|${r.background}|${r.mode}`)).toBe(true);
    }
  });

  it("offers nothing for a pair that passes", () => {
    const build = buildTheme(base);
    expect(findFix(base, build, rule("color.text.default", "color.bg.canvas"), "light")).toBeNull();
  });
});
