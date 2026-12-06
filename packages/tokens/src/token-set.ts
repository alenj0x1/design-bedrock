import {
  aliasTarget,
  assertNoVariantCycles,
  type Resolved,
  resolveAll,
  TokenError,
  type TokenMap,
  VARIANTS,
} from "./dtcg.ts";

export const MODES = ["light", "dark"] as const;
export type Mode = (typeof MODES)[number];

/**
 * Shared tokens are the same in light and dark mode; mode tokens are colors that change with
 * the mode, so every mode defines the same paths.
 */
export interface TokenSet {
  shared: TokenMap;
  modes: Record<Mode, TokenMap>;
}

export type ResolvedSet = Record<Mode, Map<string, Resolved>>;

export function tokensForMode(set: TokenSet, mode: Mode): TokenMap {
  return new Map([...set.shared, ...set.modes[mode]]);
}

/** Checks the set is consistent and resolves every token in each mode. */
export function resolveSet(set: TokenSet): ResolvedSet {
  const [first, ...others] = MODES;
  for (const mode of MODES) {
    for (const token of set.modes[mode].values()) {
      if (set.shared.has(token.path)) {
        throw new TokenError(token.path, `is defined both as a shared token and in ${mode} mode`);
      }
      if (token.type !== "color") {
        throw new TokenError(token.path, "only colors can change between light and dark mode");
      }
    }
  }
  for (const mode of others) {
    for (const [a, b] of [
      [first, mode],
      [mode, first],
    ] as const) {
      for (const path of set.modes[a].keys()) {
        if (!set.modes[b].has(path)) {
          throw new TokenError(path, `is defined in ${a} mode but not in ${b} mode`);
        }
      }
    }
  }
  // Checking every shared token directly also covers longer chains: a chain from a shared token
  // to a mode token must contain a shared token that references a mode token itself.
  for (const token of set.shared.values()) {
    const values = [token.value, ...VARIANTS.map(([variant]) => token.extensions?.[variant])];
    for (const target of values.map(aliasTarget)) {
      if (target && MODES.some((mode) => set.modes[mode].has(target))) {
        throw new TokenError(
          token.path,
          `is the same in both modes, so it cannot reference {${target}}, which changes with the mode; reference a token that is the same in both modes`,
        );
      }
    }
  }
  assertNoCycles(set);
  assertNoVariantCycles(MODES.map((mode) => tokensForMode(set, mode)));
  return {
    light: resolveAll(tokensForMode(set, "light")),
    dark: resolveAll(tokensForMode(set, "dark")),
  };
}

/**
 * Each mode can be free of loops while the CSS is not: a mode token is one custom property that
 * holds both modes in light-dark(), and the browser counts every var() in it as a dependency.
 * So the loops are looked for in the references of all modes at once.
 */
function assertNoCycles(set: TokenSet): void {
  const references = new Map<string, Map<string, Set<Mode>>>();
  const link = (path: string, value: unknown, modes: readonly Mode[]) => {
    const target = aliasTarget(value);
    if (!target) return;
    const targets = references.get(path) ?? new Map<string, Set<Mode>>();
    references.set(path, targets);
    const where = targets.get(target) ?? new Set<Mode>();
    targets.set(target, where);
    for (const mode of modes) where.add(mode);
  };
  for (const token of set.shared.values()) link(token.path, token.value, MODES);
  for (const mode of MODES) {
    for (const token of set.modes[mode].values()) link(token.path, token.value, [mode]);
  }

  const done = new Set<string>();
  const chain: string[] = [];
  const visit = (path: string): void => {
    if (done.has(path)) return;
    const start = chain.indexOf(path);
    if (start !== -1) throw cycleError([...chain.slice(start), path], references);
    chain.push(path);
    for (const target of references.get(path)?.keys() ?? []) visit(target);
    chain.pop();
    done.add(path);
  };
  for (const path of references.keys()) visit(path);
}

function cycleError(cycle: string[], references: Map<string, Map<string, Set<Mode>>>): TokenError {
  const onlyIn = new Set<Mode>();
  const steps = cycle.map((path, i) => {
    const where = i > 0 ? references.get(cycle[i - 1] as string)?.get(path) : undefined;
    if (!where || where.size === MODES.length) return path;
    for (const mode of where) onlyIn.add(mode);
    return `${path} (${[...where].join(", ")} mode)`;
  });
  const message = `circular reference: ${steps.join(" → ")}`;
  return new TokenError(
    cycle[0] as string,
    onlyIn.size > 1
      ? `${message}. Each mode color is one CSS variable that holds both modes, so this loop breaks it in both; point one of these tokens at another token`
      : message,
  );
}
