import { type ComponentSpec, type OptionSpec, SPECS } from "@design-bedrock/specs";
import { buildTheme, tokenCatalog } from "@design-bedrock/tokens";

/**
 * Token groups of raw scales. Semantic tokens point at them, and a variable is computed where it
 * is declared, so setting one by hand changes nothing that was built from it. These are the
 * groups whose tokens have no `$description` (every semantic token has one; a test checks it).
 */
export const PRIMITIVE_GROUPS = [
  "palette",
  "space",
  "radius",
  "size",
  "border-width",
  "font.family",
  "font.size",
  "font.weight",
  "font.line-height",
  "duration",
] as const;

/** Attributes that work on any element: the mode, size and motion scopes, and their values. */
export const SCOPES: Readonly<Record<string, readonly string[]>> = {
  "data-bd-mode": ["light", "dark"],
  "data-bd-size": ["sm", "md", "lg"],
  "data-bd-motion": ["none"],
};

/** Attributes the components set at run time on elements that are not components. */
export const RUNTIME_ATTRIBUTES: readonly string[] = ["data-bd-announcer", "data-bd-popover-open"];

/** Classes of `utilities.css`. */
export const UTILITY_CLASSES: readonly string[] = ["bd-sr-only"];

/** Variables that `base.css` declares, besides the tokens. */
export const SCOPE_VARIABLES: readonly string[] = ["--bd-motion-scale"];

/** What a data-bd-* attribute means on a component. */
export interface AttributeMeaning {
  key: string;
  /** Absent for a state, which the component sets itself. */
  option?: OptionSpec;
}

export interface Knowledge {
  specs: readonly ComponentSpec[];
  byName: ReadonlyMap<string, ComponentSpec>;
  /** React component name (PascalCase) to spec. */
  byReactName: ReadonlyMap<string, ComponentSpec>;
  /** Root class (`.bd-<name>` or `.bd-<parent>__<part>` for `partOf`) to spec. */
  byRootClass: ReadonlyMap<string, ComponentSpec>;
  classes: ReadonlySet<string>;
  /** Parts that are written as a class, per component. */
  parts: ReadonlyMap<string, readonly string[]>;
  /** data-bd-* attributes per component. */
  attributes: ReadonlyMap<string, ReadonlyMap<string, AttributeMeaning>>;
  /** Every data-bd-* attribute any component or scope knows, with the values it takes. */
  anyAttribute: ReadonlyMap<string, ReadonlySet<string> | null>;
  variables: ReadonlySet<string>;
  primitives: ReadonlySet<string>;
  /** Component token variables that take part in a spec's contrast pair, with the pairs. */
  contrastPairs: ReadonlyMap<string, readonly string[]>;
}

let tokens: { variables: string[]; primitives: string[] } | undefined;

function globalTokens(): { variables: string[]; primitives: string[] } {
  if (!tokens) {
    const catalog = tokenCatalog(buildTheme().json);
    const primitive = (path: string) =>
      PRIMITIVE_GROUPS.some((group) => path === group || path.startsWith(`${group}.`));
    tokens = {
      variables: catalog.map((entry) => entry.css),
      primitives: catalog.filter((entry) => primitive(entry.path)).map((entry) => entry.css),
    };
  }
  return tokens;
}

export const pascalCase = (name: string) =>
  name.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());

export const componentVariable = (component: string, token: string) =>
  `--bd-${component}-${token.replaceAll(".", "-")}`;

/** A part is written as a class unless it is drawn by CSS as a pseudo-element. */
const hasClass = (element: string | readonly string[]) =>
  (typeof element === "string" ? [element] : element).some((e) => !e.startsWith("::"));

const cache = new WeakMap<readonly ComponentSpec[], Knowledge>();

/** Everything the rules check against, read from the specs and the tokens once per spec list. */
export function knowledge(specs: readonly ComponentSpec[] = SPECS): Knowledge {
  const cached = cache.get(specs);
  if (cached) return cached;
  const classes = new Set(UTILITY_CLASSES);
  const byRootClass = new Map<string, ComponentSpec>();
  const parts = new Map<string, string[]>();
  const attributes = new Map<string, Map<string, AttributeMeaning>>();
  const anyAttribute = new Map<string, Set<string> | null>();
  const addAny = (name: string, values: readonly string[] | null) => {
    const current = anyAttribute.get(name);
    if (current === null) return;
    if (values === null) anyAttribute.set(name, null);
    else anyAttribute.set(name, new Set([...(current ?? []), ...values]));
  };
  for (const [name, values] of Object.entries(SCOPES)) addAny(name, values);
  for (const name of RUNTIME_ATTRIBUTES) addAny(name, null);
  const { variables, primitives } = globalTokens();
  const allVariables = new Set([...variables, ...SCOPE_VARIABLES]);

  for (const spec of specs) {
    const owner = spec.partOf?.component ?? spec.name;
    const rootClass = spec.partOf ? `bd-${owner}__${spec.partOf.part}` : `bd-${spec.name}`;
    classes.add(rootClass);
    byRootClass.set(rootClass, spec);
    const own = spec.anatomy
      .filter((part) => part.part !== "root" && hasClass(part.element))
      .map((part) => part.part);
    const ownerParts = parts.get(owner) ?? [];
    for (const part of own) {
      if (!ownerParts.includes(part)) ownerParts.push(part);
      classes.add(`bd-${owner}__${part}`);
    }
    if (spec.partOf && !ownerParts.includes(spec.partOf.part)) {
      ownerParts.push(spec.partOf.part);
    }
    parts.set(owner, ownerParts);
    const meanings = new Map<string, AttributeMeaning>();
    for (const [key, option] of Object.entries(spec.options)) {
      const reflect = option.reflect;
      if (!reflect || !("attribute" in reflect) || !reflect.attribute.startsWith("data-bd-")) {
        continue;
      }
      meanings.set(reflect.attribute, { key, option });
      addAny(reflect.attribute, option.type === "enum" ? (option.values ?? []) : null);
    }
    for (const state of spec.states) {
      const data = state.expose.data;
      if (data?.startsWith("data-bd-") && !meanings.has(data)) {
        meanings.set(data, { key: state.name });
        addAny(data, null);
      }
    }
    attributes.set(spec.name, meanings);
    for (const token of spec.tokens) allVariables.add(componentVariable(spec.name, token.name));
  }

  const names = new Map(specs.map((spec) => [spec.name, spec]));
  const variableOf = (path: string): string | undefined => {
    const dot = path.indexOf(".");
    const spec = names.get(path.slice(0, dot));
    const token = path.slice(dot + 1);
    if (dot === -1 || !spec?.tokens.some((t) => t.name === token)) return undefined;
    return componentVariable(spec.name, token);
  };
  const contrastPairs = new Map<string, string[]>();
  for (const spec of specs) {
    for (const pair of spec.contrast ?? []) {
      for (const background of pair.backgrounds) {
        const text = `${pair.foreground} on ${background} (${pair.minimum}:1)`;
        for (const path of [pair.foreground, background]) {
          const variable = variableOf(path);
          if (!variable) continue;
          const list = contrastPairs.get(variable) ?? [];
          if (!list.includes(text)) list.push(text);
          contrastPairs.set(variable, list);
        }
      }
    }
  }

  const result: Knowledge = {
    specs,
    byName: new Map(specs.map((spec) => [spec.name, spec])),
    byReactName: new Map(specs.map((spec) => [pascalCase(spec.name), spec])),
    byRootClass,
    classes,
    parts,
    attributes,
    anyAttribute,
    variables: allVariables,
    primitives: new Set(primitives),
    contrastPairs,
  };
  cache.set(specs, result);
  return result;
}
