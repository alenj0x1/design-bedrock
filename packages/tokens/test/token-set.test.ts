import { describe, expect, it } from "vitest";
import { baseTokenSet, DEFAULT_THEME } from "../src/base.ts";
import { buildTheme } from "../src/build.ts";
import { TokenError } from "../src/dtcg.ts";
import { applyTheme, type ColorRole, parseTheme } from "../src/theme.ts";
import { resolveSet } from "../src/token-set.ts";

const DEFAULT_COLORS = parseTheme(DEFAULT_THEME).colors as Record<ColorRole, string>;

const themed = (theme: unknown) => applyTheme(baseTokenSet(), parseTheme(theme), DEFAULT_COLORS);

describe("resolveSet", () => {
  it("resolves the built-in theme", () => {
    const resolved = resolveSet(themed(DEFAULT_THEME));
    expect(resolved.light.get("color.text.default")).toEqual(
      resolved.light.get("palette.gray.900"),
    );
    expect(resolved.dark.get("color.text.default")).toEqual(resolved.dark.get("palette.gray.150"));
  });

  it("finds a loop that runs through both modes", () => {
    const set = themed({
      name: "Loop",
      modes: {
        light: { color: { accent: { soft: { $value: "{color.danger.soft}" } } } },
        dark: { color: { danger: { soft: { $value: "{color.accent.soft}" } } } },
      },
    });
    expect(() => resolveSet(set)).toThrow(
      "color.accent.soft: circular reference: color.accent.soft → color.danger.soft (light mode) → color.accent.soft (dark mode)",
    );
    expect(() => resolveSet(set)).toThrow("so this loop breaks it in both");
  });

  it("finds a loop in one mode", () => {
    const set = themed(DEFAULT_THEME);
    for (const [path, target] of [
      ["color.accent.soft", "color.danger.soft"],
      ["color.danger.soft", "color.accent.soft"],
    ] as const) {
      set.modes.dark.set(path, {
        path,
        type: "color",
        value: `{${target}}`,
        description: undefined,
      });
    }
    let error: unknown;
    try {
      resolveSet(set);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(TokenError);
    expect((error as Error).message).toBe(
      "color.accent.soft: circular reference: color.accent.soft → color.danger.soft (dark mode) → color.accent.soft (dark mode)",
    );
  });

  it("keeps shared tokens from following the mode", () => {
    expect(() =>
      buildTheme({
        name: "A",
        tokens: { palette: { accent: { "100": { $value: "{color.text.default}" } } } },
      }),
    ).toThrow(
      "palette.accent.100: is the same in both modes, so it cannot reference {color.text.default}, which changes with the mode",
    );
  });

  it("keeps the preferences of shared tokens from following the mode", () => {
    const set = themed({
      name: "A",
      tokens: {
        palette: {
          accent: {
            "100": {
              $value: "{palette.gray.100}",
              $extensions: { "dev.design-bedrock": { contrastMore: "{color.text.default}" } },
            },
          },
        },
      },
    });
    expect(() => resolveSet(set)).toThrow(
      "palette.accent.100: is the same in both modes, so it cannot reference {color.text.default}",
    );
  });

  it("lets mode tokens reference other mode tokens", () => {
    const { json } = buildTheme({
      name: "A",
      modes: { dark: { color: { "focus-ring": { $value: "{color.accent.solid}" } } } },
    });
    expect(json.tokens["color.focus-ring"]).toMatchObject({
      alias: { light: "palette.accent.600", dark: "color.accent.solid" },
    });
  });
});
