import registryData from "./components.registry.json" with { type: "json" };
import type { ContrastRule } from "./contrast.ts";
import { type ComponentRule, cssValue, cssVar } from "./css.ts";
import {
  aliasTarget,
  closestPath,
  EXTENSION,
  flattenTree,
  isPlainObject,
  isSafeText,
  quoted,
  type RawToken,
  type Resolved,
  TOKEN_TYPES,
  TokenError,
  type TokenType,
  validateValue,
} from "./dtcg.ts";
import { MODES, type Mode, type ResolvedSet } from "./token-set.ts";

/** A token a component reads before its fallback, as `--bd-<component>-<name>`. */
export interface ComponentToken {
  component: string;
  /** The component's name, a dot and the token's name, such as "button.pressed-bg". */
  path: string;
  type: TokenType;
  /** A global token path, or a CSS keyword: "transparent" or "currentColor". */
  fallback: string;
  description: string;
}

export type BehaviorValue = string | number | boolean;

/** Per component, the options whose default a theme changes, with their values. */
export type ThemeBehavior = Record<string, Record<string, BehaviorValue>>;

/** An option a theme may give a new default, as its spec declares it. */
export interface BehaviorOption {
  type: "boolean" | "enum" | "number" | "string";
  default: BehaviorValue | null;
  values?: string[];
  min?: number;
  max?: number;
  maxLength?: number;
}

/**
 * What the component specs let a theme set, without their prose: components.registry.json,
 * written from @design-bedrock/specs by scripts/write-registry.ts, so a build never loads the
 * specs.
 */
export interface RegistryData {
  components: {
    /** The component's name: its root class is `.bd-<name>`. */
    name: string;
    tokens: { name: string; type: TokenType; fallback: string; description: string }[];
    /** Every option's name, so a theme that sets one where it cannot is told why. */
    options: string[];
    behavior: Record<string, BehaviorOption>;
    contrast: { foreground: string; backgrounds: string[]; minimum: number }[];
  }[];
}

/** What the specs let a theme set. Built from the specs only, never from a theme. */
export interface ComponentRegistry {
  /** Every component token by path, sorted by path. */
  tokens: Map<string, ComponentToken>;
  /** Per component, the names of all its options: the themeable ones are in `behavior`. */
  options: Map<string, Set<string>>;
  behavior: Map<string, Map<string, BehaviorOption>>;
  /** The pairs the specs ask to check, one rule per background. */
  contrast: ContrastRule[];
}

const KEYWORDS = new Set(["transparent", "currentColor"]);
const BEHAVIOR_TYPES = new Set(["boolean", "enum", "number", "string"]);
const COMPONENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** The limits validateValue and isSafeText use for token values and text (dtcg.ts). */
const MAX_NUMBER = 1e6;
const MAX_TEXT = 300;
const EXTENSION_PATH = `$extensions[${JSON.stringify(EXTENSION)}]`;

const byPath = new Intl.Collator("en", { numeric: true }).compare;

/**
 * Reads the registry data into what a theme may set. Data that breaks a rule here is a bug in
 * this repository, not in a theme, so it throws a plain Error.
 */
export function createRegistry(data: RegistryData): ComponentRegistry {
  const tokens: ComponentToken[] = [];
  const options = new Map<string, Set<string>>();
  const behavior = new Map<string, Map<string, BehaviorOption>>();
  const contrast: ContrastRule[] = [];
  const cssNames = new Map<string, string>();
  for (const component of data.components) {
    if (!COMPONENT_NAME.test(component.name) || options.has(component.name)) {
      throw new Error(
        `${JSON.stringify(component.name)} is not a unique kebab-case component name`,
      );
    }
    options.set(component.name, new Set(component.options));
    for (const token of component.tokens) {
      const path = `${component.name}.${token.name}`;
      const css = cssVar(path);
      const other = cssNames.get(css);
      if (other) throw new Error(`component tokens ${other} and ${path} are both ${css}`);
      cssNames.set(css, path);
      if (!(TOKEN_TYPES as readonly string[]).includes(token.type)) {
        throw new Error(`${path} has the unknown type ${token.type}`);
      }
      if (
        KEYWORDS.has(token.fallback) ? token.type !== "color" : !aliasTarget(`{${token.fallback}}`)
      ) {
        throw new Error(`${path} falls back to ${token.fallback}, which is not a token path`);
      }
      const { type, fallback, description } = token;
      tokens.push({ component: component.name, path, type, fallback, description });
    }
    const themeable = new Map<string, BehaviorOption>();
    for (const [name, option] of Object.entries(component.behavior)) {
      if (!BEHAVIOR_TYPES.has(option.type)) {
        throw new Error(`${component.name}.${name}: a theme cannot set ${option.type} options`);
      }
      themeable.set(name, option);
    }
    if (themeable.size > 0) behavior.set(component.name, themeable);
  }
  const known = new Map(tokens.map((token) => [token.path, token]));
  for (const component of data.components) {
    for (const pair of component.contrast) {
      for (const path of [pair.foreground, ...pair.backgrounds]) {
        const token = known.get(path);
        if (path.startsWith(`${component.name}.`) && token?.component !== component.name) {
          throw new Error(
            `${component.name} checks the contrast of ${path}, which is not its token`,
          );
        }
        if (token && (token.type !== "color" || token.fallback === "currentColor")) {
          throw new Error(`${path} has no color of its own to check the contrast of`);
        }
      }
      for (const background of pair.backgrounds) {
        contrast.push({ foreground: pair.foreground, background, minimum: pair.minimum });
      }
    }
  }
  tokens.sort((a, b) => byPath(a.path, b.path));
  return {
    tokens: new Map(tokens.map((token) => [token.path, token])),
    options,
    behavior,
    contrast,
  };
}

let registry: ComponentRegistry | undefined;

/** The registry of the published specs, read once. */
export function componentRegistry(): ComponentRegistry {
  registry ??= createRegistry(registryData as RegistryData);
  return registry;
}

/** The color pairs the component specs ask every build to check, besides CONTRAST_RULES. */
export const COMPONENT_CONTRAST_RULES: readonly ContrastRule[] = componentRegistry().contrast;

function inWords(items: readonly string[]): string {
  return items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function suggestion(name: string, candidates: readonly string[]): string {
  const guess = closestPath(name, [...candidates]);
  return guess ? `did you mean ${guess}?` : `use ${inWords(candidates)}`;
}

/**
 * Reads the `components` tree of a theme, or of one mode: component names, then the tokens their
 * spec declares. Only colors change with the mode. Literal values are checked here; aliases once
 * the global tokens are built (resolveComponents).
 */
export function parseComponentTokens(input: unknown, mode?: Mode): RawToken[] {
  const where = mode ? `modes.${mode}.components` : "components";
  const { tokens } = componentRegistry();
  const allowed = [...tokens.values()].filter((token) => !mode || token.type === "color");
  const components = [...new Set(allowed.map((token) => token.component))];
  if (!isPlainObject(input)) {
    throw new TokenError(
      where,
      'must be an object of components and their tokens, such as {"button": {"radius": {"$value": "{radius.full}"}}}',
    );
  }
  for (const key of Object.keys(input)) {
    if (key.startsWith("$") || components.includes(key)) continue;
    const exists = [...tokens.values()].some((token) => token.component === key);
    throw new TokenError(
      where,
      exists
        ? `${quoted(key)} has no color tokens, and only colors change with the mode: set its tokens under "components"`
        : `${quoted(key)} is not a component with tokens; ${suggestion(key, components)}`,
    );
  }
  const raws = flattenTree(input, where);
  for (const raw of raws) {
    const path = raw.path.slice(where.length + 1);
    const token = tokens.get(path);
    if (!token) {
      const component = path.split(".")[0] as string;
      const own = allowed.filter((t) => t.component === component).map((t) => t.path);
      throw new TokenError(
        raw.path,
        `is not a token of ${component}${mode ? " that changes with the mode" : ""}; ${suggestion(path, own)}`,
      );
    }
    if (mode && token.type !== "color") {
      throw new TokenError(
        raw.path,
        `is a ${token.type} token, the same in both modes: set it under "components"`,
      );
    }
    // As in DTCG, an alias takes the type of its target before the type of its group.
    const declared = raw.type ?? (aliasTarget(raw.value) ? undefined : raw.groupType);
    if (declared && declared !== token.type) {
      throw new TokenError(raw.path, `is a ${token.type} token, not ${declared}`);
    }
    if (raw.extensions) {
      throw new TokenError(
        raw.path,
        `${EXTENSION_PATH} goes on global tokens: set the preference on the token this one references`,
      );
    }
    if (!aliasTarget(raw.value)) validateValue(token.type, raw.value, raw.path);
    raw.path = path;
  }
  return raws;
}

function optionValue(option: BehaviorOption, value: unknown, path: string): BehaviorValue {
  switch (option.type) {
    case "boolean":
      if (typeof value === "boolean") return value;
      throw new TokenError(path, "must be true or false");
    case "enum": {
      const values = option.values ?? [];
      if (typeof value === "string" && values.includes(value)) return value;
      const shown = typeof value === "string" ? `${quoted(value)} is not a value; ` : "";
      throw new TokenError(path, `${shown}use ${inWords(values.map((v) => JSON.stringify(v)))}`);
    }
    case "number": {
      const min = option.min ?? -MAX_NUMBER;
      const max = option.max ?? MAX_NUMBER;
      if (typeof value === "number" && value >= min && value <= max) return value;
      throw new TokenError(path, `must be a number from ${min} to ${max}`);
    }
    default: {
      const max = option.maxLength ?? MAX_TEXT;
      if (isSafeText(value, max)) return value;
      throw new TokenError(
        path,
        `must be text of 1 to ${max} characters, without control characters`,
      );
    }
  }
}

/** Reads a theme's `behavior`: per component, new defaults for the options its spec lets a theme set. */
export function parseBehavior(input: unknown): ThemeBehavior {
  const { behavior, options } = componentRegistry();
  if (!isPlainObject(input)) {
    throw new TokenError(
      "behavior",
      'must be an object of components and their options, such as {"button": {"focusableWhenDisabled": true}}',
    );
  }
  const read: ThemeBehavior = {};
  for (const [component, themeable] of behavior) {
    if (!Object.hasOwn(input, component)) continue;
    const values = input[component];
    const where = `behavior.${component}`;
    if (!isPlainObject(values)) throw new TokenError(where, "must be an object of options");
    const own: Record<string, BehaviorValue> = {};
    for (const [name, option] of themeable) {
      if (Object.hasOwn(values, name))
        own[name] = optionValue(option, values[name], `${where}.${name}`);
    }
    for (const name of Object.keys(values)) {
      if (themeable.has(name)) continue;
      const names = [...themeable.keys()];
      throw new TokenError(
        where,
        options.get(component)?.has(name)
          ? `${quoted(name)} is set where the component is used, not in a theme; a theme can set ${inWords(names)}`
          : `${quoted(name)} is not an option of ${component} a theme can set; ${suggestion(name, names)}`,
      );
    }
    read[component] = own;
  }
  for (const component of Object.keys(input)) {
    if (behavior.has(component)) continue;
    const names = [...behavior.keys()];
    throw new TokenError(
      "behavior",
      options.has(component)
        ? `${quoted(component)} has no options a theme can set`
        : `${quoted(component)} is not a component with options a theme can set; ${suggestion(component, names)}`,
    );
  }
  return read;
}

export interface ComponentTokenJson {
  type: TokenType;
  css: string;
  /** Tokens that are not colors are the same in both modes. */
  value?: string;
  light?: string;
  dark?: string;
  alias?: string | { light?: string; dark?: string };
  description: string;
}

export interface ResolvedComponents {
  /** Per component, in name order, the CSS declarations of the tokens the theme sets. */
  rules: ComponentRule[];
  /** The tokens the theme sets, by component and token name. */
  json: Record<string, Record<string, ComponentTokenJson>>;
  /** The final value of every component color in each mode, set or fallen back, for contrast. */
  colors: ResolvedSet;
}

const TRANSPARENT: Resolved = {
  type: "color",
  value: { colorSpace: "srgb", components: [0, 0, 0], alpha: 0 },
};

interface Value {
  /** What the CSS variable holds: var() of an alias, a literal, or the fallback. */
  css: string;
  /** The final value, or undefined for currentColor. */
  final: Resolved | undefined;
  alias: string | undefined;
}

function fallbackValue(token: ComponentToken, resolved: Map<string, Resolved>): Value {
  if (token.fallback === "transparent") {
    return { css: "transparent", final: TRANSPARENT, alias: undefined };
  }
  if (token.fallback === "currentColor") {
    return { css: "currentColor", final: undefined, alias: undefined };
  }
  const final = resolved.get(token.fallback);
  if (final?.type !== token.type) {
    throw new Error(`${token.path} falls back to ${token.fallback}, which is not a ${token.type}`);
  }
  return { css: `var(${cssVar(token.fallback)})`, final, alias: token.fallback };
}

function setValue(
  raw: RawToken,
  token: ComponentToken,
  resolved: Map<string, Resolved>,
  where: string,
): Value {
  const target = aliasTarget(raw.value);
  if (!target) {
    return {
      css: cssValue(token.type, raw.value, where),
      final: { type: token.type, value: raw.value },
      alias: undefined,
    };
  }
  const final = resolved.get(target);
  if (!final) {
    const hint = componentRegistry().tokens.has(target)
      ? ": a component token can reference global tokens only"
      : "";
    throw new TokenError(where, `references unknown token {${target}}${hint}`);
  }
  if (final.type !== token.type) {
    throw new TokenError(
      where,
      `is a ${token.type} token but references {${target}}, which is ${final.type}`,
    );
  }
  return { css: `var(${cssVar(target)})`, final, alias: target };
}

/**
 * Gives the component tokens a theme sets their value in each mode (a mode's own value, else the
 * shared one, else the fallback) and writes them. Every component color gets its final value for
 * the contrast checks, set or not.
 */
export function resolveComponents(
  shared: readonly RawToken[],
  modes: Readonly<Record<Mode, readonly RawToken[]>>,
  resolved: ResolvedSet,
): ResolvedComponents {
  const { tokens } = componentRegistry();
  const rules: ComponentRule[] = [];
  const json: ResolvedComponents["json"] = {};
  const colors: ResolvedSet = { light: new Map(), dark: new Map() };
  const sharedByPath = new Map(shared.map((raw) => [raw.path, raw]));
  const modeByPath = Object.fromEntries(
    MODES.map((mode) => [mode, new Map(modes[mode].map((raw) => [raw.path, raw]))]),
  ) as Record<Mode, Map<string, RawToken>>;
  for (const [path, token] of tokens) {
    const isSet = sharedByPath.has(path) || MODES.some((mode) => modeByPath[mode].has(path));
    if (!isSet && token.type !== "color") continue;
    const values = {} as Record<Mode, Value>;
    for (const mode of MODES) {
      const own = modeByPath[mode].get(path);
      const raw = own ?? sharedByPath.get(path);
      const where = own ? `modes.${mode}.components.${path}` : `components.${path}`;
      values[mode] = raw
        ? setValue(raw, token, resolved[mode], where)
        : fallbackValue(token, resolved[mode]);
      const final = values[mode].final;
      if (token.type === "color" && final) colors[mode].set(path, final);
    }
    if (!isSet) continue;
    const { light, dark } = values;
    const css = light.css === dark.css ? light.css : `light-dark(${light.css}, ${dark.css})`;
    const declaration = `${cssVar(path)}: ${css};`;
    const rule = rules.find((r) => r.component === token.component);
    if (rule) rule.declarations.push(declaration);
    else rules.push({ component: token.component, declarations: [declaration] });
    const final = (value: Value) =>
      value.final ? cssValue(token.type, value.final.value, path) : value.css;
    const name = path.slice(token.component.length + 1);
    const description =
      (modeByPath.light.get(path) ?? modeByPath.dark.get(path) ?? sharedByPath.get(path))
        ?.description ?? token.description;
    const entry: ComponentTokenJson =
      token.type === "color"
        ? {
            type: token.type,
            css: cssVar(path),
            light: final(light),
            dark: final(dark),
            ...(light.alias || dark.alias
              ? {
                  alias: {
                    ...(light.alias ? { light: light.alias } : {}),
                    ...(dark.alias ? { dark: dark.alias } : {}),
                  },
                }
              : {}),
            description,
          }
        : {
            type: token.type,
            css: cssVar(path),
            value: final(light),
            ...(light.alias ? { alias: light.alias } : {}),
            description,
          };
    json[token.component] ??= {};
    (json[token.component] as Record<string, ComponentTokenJson>)[name] = entry;
  }
  return { rules, json, colors };
}
