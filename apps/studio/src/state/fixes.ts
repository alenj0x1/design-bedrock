import { type BuildResult, buildTheme, type ContrastResult } from "@design-bedrock/tokens";
import { aliasStep, type ContrastPair, pairRatio, palettes } from "./inventory.ts";
import { type Mode, overrideOf, setToken, type ThemeDoc } from "./theme-doc.ts";

// One-click contrast fixes: the nearest palette step that makes a failing pair pass without
// breaking another. Pure; every candidate is checked with the real builder before it is offered.

export interface ContrastFix {
  /** The token that moves, the foreground or the background of the pair. */
  token: string;
  mode: Mode;
  family: string;
  step: string;
  /** The ratio of the pair once the fix is applied, from the real build. */
  ratio: number;
}

/** Builds a fix costs at most per token: the quick estimate rules out the rest. */
const MAX_BUILDS = 6;

function failures(results: readonly ContrastResult[]): Set<string> {
  return new Set(
    results.filter((r) => !r.pass).map((r) => `${r.foreground}|${r.background}|${r.mode}`),
  );
}

/**
 * The fix for a pair that fails in one mode. The token the person changed goes first, then the
 * foreground, then the background; steps are tried from the nearest to the current one.
 */
export function findFix(
  doc: ThemeDoc,
  build: BuildResult,
  pair: Pick<ContrastPair, "foreground" | "background" | "minimum">,
  mode: Mode,
): ContrastFix | null {
  const before = failures(build.contrast);
  const key = `${pair.foreground}|${pair.background}|${mode}`;
  if (!before.has(key)) return null;
  const families = palettes(build);
  const tokens = [pair.foreground, pair.background].sort(
    (a, b) =>
      Number(overrideOf(doc, b, mode) !== undefined) -
      Number(overrideOf(doc, a, mode) !== undefined),
  );
  for (const token of tokens) {
    let builds = 0;
    const json = build.json.tokens[token];
    const current = json ? aliasStep(json, mode) : null;
    const family = current && families.find((f) => f.name === current.family);
    if (!current || !family) continue;
    const at = family.steps.findIndex((s) => s.step === current.step);
    const candidates = family.steps
      .map((s, i) => ({ ...s, distance: Math.abs(i - at) }))
      .filter((s) => s.distance > 0)
      .sort((a, b) => a.distance - b.distance);
    for (const candidate of candidates) {
      const estimate = pairRatio(build, pair, mode, { path: token, color: candidate.color });
      if (estimate === null || estimate < pair.minimum) continue;
      if (++builds > MAX_BUILDS) break;
      const next = setToken(doc, token, `{palette.${family.name}.${candidate.step}}`, mode);
      let result: BuildResult;
      try {
        result = buildTheme(next);
      } catch {
        continue;
      }
      const after = failures(result.contrast);
      // The pair passes and nothing that passed before fails now.
      if (after.has(key) || [...after].some((f) => !before.has(f))) continue;
      const ratio = result.contrast.find(
        (r) =>
          r.foreground === pair.foreground && r.background === pair.background && r.mode === mode,
      )?.ratio;
      if (ratio === undefined) continue;
      return { token, mode, family: family.name, step: candidate.step, ratio };
    }
  }
  return null;
}

/** Applies a fix to the newest document. */
export function applyFix(doc: ThemeDoc, fix: ContrastFix): ThemeDoc {
  return setToken(doc, fix.token, `{palette.${fix.family}.${fix.step}}`, fix.mode);
}
