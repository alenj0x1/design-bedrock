import { DEFAULT_THEME } from "./base.ts";
import { buildTheme } from "./build.ts";
import { type BehaviorOption, type ComponentRegistry, componentRegistry } from "./components.ts";
import { cssVar } from "./css.ts";
import {
  aliasTarget,
  EXTENSION,
  SYSTEM_COLORS,
  TOKEN_TYPES,
  type Token,
  TokenError,
  type TokenType,
  VARIANTS,
} from "./dtcg.ts";
import { PALETTE_STEPS } from "./palette.ts";
import { COLOR_ROLES, parseTheme } from "./theme.ts";
import { MODES, type TokenSet } from "./token-set.ts";

export const THEME_SCHEMA_ID = "https://designbedrock.alenj.dev/schemas/theme.v1.schema.json";

type JsonSchema = Record<string, unknown>;

/** The limits parseTheme and validateValue apply (dtcg.ts); the parity tests keep them equal. */
const MAX_DEPTH = 32;
const MAX_NAME = 100;
const MAX_TEXT = 300;
const MAX_NUMBER = 1e6;
const MAX_FAMILIES = 32;
const MAX_THEME_NAME = 80;
const FONT_WEIGHT_KEYWORDS = [
  "thin",
  "hairline",
  "extra-light",
  "ultra-light",
  "light",
  "normal",
  "regular",
  "book",
  "medium",
  "semi-bold",
  "demi-bold",
  "bold",
  "extra-bold",
  "ultra-bold",
  "black",
  "heavy",
  "extra-black",
  "ultra-black",
];

const NAME = `^[A-Za-z0-9_-]{1,${MAX_NAME}}$`;
const ALIAS = "^\\{[A-Za-z0-9_-]+(\\.[A-Za-z0-9_-]+)*\\}$";
const GROUP_KEYS = ["$type", "$description", "$extensions", "$deprecated"];

/** C0 and C1 controls, line and paragraph separators, bidi controls and lone surrogates. */
const UNSAFE: [number, number][] = [
  [0x00, 0x1f],
  [0x7f, 0x9f],
  [0x2028, 0x2029],
  [0x202a, 0x202e],
  [0x2066, 0x2069],
  [0xd800, 0xdfff],
];
const unicodeEscape = (code: number) => `\\u${code.toString(16).padStart(4, "0")}`;
const UNSAFE_PATTERN = `^[^${UNSAFE.map((range) => range.map(unicodeEscape).join("-")).join("")}]*$`;

const ref = (name: string): JsonSchema => ({ $ref: `#/$defs/${name}` });

const byPath = new Intl.Collator("en", { numeric: true }).compare;

type Tree = Map<string, Tree | Token>;
type Scope = "shared" | "mode" | "component";

function toTree(tokens: Iterable<Token>): Tree {
  const root: Tree = new Map();
  for (const token of tokens) {
    const names = token.path.split(".");
    const last = names.pop() as string;
    let node = root;
    for (const name of names) {
      const next = node.get(name) ?? new Map();
      if (!(next instanceof Map)) throw new TokenError(token.path, "is inside another token");
      node.set(name, next);
      node = next;
    }
    if (node.has(last)) throw new TokenError(token.path, "is both a token and a group");
    node.set(last, token);
  }
  return root;
}

function typesIn(tree: Tree, types = new Set<TokenType>()): Set<TokenType> {
  for (const node of tree.values()) {
    if (node instanceof Map) typesIn(node, types);
    else types.add(node.type);
  }
  return types;
}

function groupSchema(tree: Tree, depth: number, scope: Scope): JsonSchema {
  const types = [...typesIn(tree)];
  const properties: Record<string, JsonSchema | false> = {
    // A $type that is not the type of every token in the group is refused, though the builder
    // only refuses it when a token without its own $type inherits it.
    $type: types.length === 1 ? { const: types[0] } : false,
    $description: ref("description"),
    $extensions: ref("group-extensions"),
    $deprecated: ref("deprecated"),
  };
  for (const [name, node] of tree) {
    properties[name] =
      node instanceof Map
        ? groupSchema(node, depth + 1, scope)
        : leafSchema(node, depth + 1, scope);
  }
  return {
    type: "object",
    $ref: depth > 0 ? "#/$defs/group" : "#/$defs/root-group",
    properties,
    additionalProperties: depth < MAX_DEPTH ? ref(`empty-group-${depth + 1}`) : false,
  };
}

function leafSchema(token: Token, depth: number, scope: Scope): JsonSchema {
  const css = cssVar(token.path);
  const anyOf = [ref(`${scope}-token-${token.type}`), ref(`empty-group-${depth}`)];
  if (scope === "component") {
    // A component token's value is its fallback, which the component reads where it is drawn.
    // It is no default: set as an alias, it would be computed on the theme's element instead, and
    // a token that a size scope changes there would stop following the size.
    return {
      description: `${token.description} (${css}; when not set, ${aliasTarget(token.value) ?? token.value})`,
      anyOf,
    };
  }
  return {
    description: token.description ? `${token.description} (${css})` : css,
    default: { $value: structuredClone(token.value) },
    anyOf,
  };
}

/** The component tokens as tokens whose value is their fallback, for the schema's trees. */
function componentTokens(registry: ComponentRegistry, colorsOnly: boolean): Token[] {
  return [...registry.tokens.values()]
    .filter((token) => !colorsOnly || token.type === "color")
    .map(({ path, type, fallback, description }) => ({
      path,
      type,
      value: aliasTarget(`{${fallback}}`) ? `{${fallback}}` : fallback,
      description,
    }));
}

/** The `components` group of a theme or a mode: only the components and tokens of the specs. */
function componentsSchema(tokens: Token[]): JsonSchema {
  return { ...groupSchema(toTree(tokens), 0, "component"), additionalProperties: false };
}

function optionSchema(component: string, name: string, option: BehaviorOption): JsonSchema {
  const about = {
    description: `The default of ${component}'s ${name} option; see its spec in @design-bedrock/specs.`,
    default: option.default,
  };
  switch (option.type) {
    case "boolean":
      return { ...about, type: "boolean" };
    case "enum":
      return { ...about, enum: [...(option.values ?? [])] };
    case "number":
      return {
        ...about,
        type: "number",
        minimum: option.min ?? -MAX_NUMBER,
        maximum: option.max ?? MAX_NUMBER,
      };
    default:
      return {
        ...about,
        type: "string",
        $ref: "#/$defs/text",
        maxLength: option.maxLength ?? MAX_TEXT,
      };
  }
}

function behaviorSchema(registry: ComponentRegistry): JsonSchema {
  return {
    description:
      "New defaults for component options that a theme may set, per component. They reach tokens.json, not the CSS: the components read them from there. A component without the option set keeps its spec's default.",
    examples: [{ button: { focusableWhenDisabled: true } }],
    type: "object",
    additionalProperties: false,
    properties: Object.fromEntries(
      [...registry.behavior].map(([component, options]) => [
        component,
        {
          description: `Defaults of ${component} options.`,
          type: "object",
          additionalProperties: false,
          properties: Object.fromEntries(
            [...options].map(([name, option]) => [name, optionSchema(component, name, option)]),
          ),
        },
      ]),
    ),
  };
}

function valueSchemas(): Record<TokenType, JsonSchema> {
  const bounded = { type: "number", minimum: -MAX_NUMBER, maximum: MAX_NUMBER };
  const fraction = { type: "number", minimum: 0, maximum: 1 };
  const amount = (units: string[], minimum: number) => ({
    type: "object",
    required: ["value", "unit"],
    additionalProperties: false,
    properties: {
      value: { type: "number", minimum, maximum: MAX_NUMBER },
      unit: { enum: units },
    },
  });
  const family = { type: "string", $ref: "#/$defs/text", maxLength: MAX_NAME, pattern: "^[^,]*$" };
  return {
    color: {
      type: "object",
      required: ["colorSpace", "components"],
      additionalProperties: false,
      properties: {
        colorSpace: { const: "srgb" },
        components: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          items: { anyOf: [{ const: "none" }, fraction] },
        },
        alpha: fraction,
        hex: {
          description: "The components as #rrggbb: it must match them.",
          type: "string",
          pattern: "^#[0-9a-fA-F]{6}$",
        },
      },
    },
    dimension: amount(["px", "rem"], -MAX_NUMBER),
    duration: amount(["ms", "s"], 0),
    fontFamily: {
      anyOf: [
        { ...family, not: { type: "string", pattern: ALIAS } },
        { type: "array", minItems: 1, maxItems: MAX_FAMILIES, items: family },
      ],
    },
    fontWeight: {
      anyOf: [{ type: "number", minimum: 1, maximum: 1000 }, { enum: FONT_WEIGHT_KEYWORDS }],
    },
    cubicBezier: {
      type: "array",
      minItems: 4,
      prefixItems: [fraction, bounded, fraction, bounded],
      items: false,
    },
    number: bounded,
  };
}

/**
 * Per type: its literal values, the aliases that may stand for them, design-bedrock's extensions,
 * and a token of each scope. A shared token may only reference shared tokens; a mode token and
 * an extension may reference any token of the type.
 */
function tokenDefs(set: TokenSet, componentTypes: ReadonlySet<TokenType>): JsonSchema {
  const paths = (tokens: Iterable<Token>) => {
    const byType = new Map<TokenType, string[]>();
    for (const { type, path } of tokens) byType.set(type, [...(byType.get(type) ?? []), path]);
    return byType;
  };
  const shared = paths(set.shared.values());
  const mode = paths(set.modes[MODES[0]].values());
  const aliases = (list: string[]) => ({ enum: list.sort(byPath).map((path) => `{${path}}`) });
  const values = valueSchemas();
  const defs: JsonSchema = {};
  for (const type of TOKEN_TYPES) {
    const ofShared = shared.get(type) ?? [];
    const ofMode = mode.get(type) ?? [];
    const ofComponents = componentTypes.has(type);
    if (ofShared.length + ofMode.length === 0 && !ofComponents) continue;
    const either = (alias: string) => ({ anyOf: [ref(`value-${type}`), ref(alias)] });
    defs[`value-${type}`] = values[type];
    defs[`alias-${type}`] = aliases([...ofShared, ...ofMode]);
    defs[`extension-${type}`] = {
      description: "Values design-bedrock uses under the user's preferences.",
      type: "object",
      additionalProperties: false,
      properties: {
        ...(type === "color"
          ? {
              forcedColors: {
                description: "The system color this token takes in forced-colors mode.",
                enum: [...SYSTEM_COLORS],
              },
            }
          : {}),
        ...Object.fromEntries(
          VARIANTS.map(([variant, media]) => [
            variant,
            { description: `The value under ${media}.`, ...either(`alias-${type}`) },
          ]),
        ),
      },
    };
    const token = (alias: string, extension: JsonSchema | false = ref(`extension-${type}`)) => ({
      type: "object",
      required: ["$value"],
      additionalProperties: false,
      properties: {
        $value: either(alias),
        $type: { const: type },
        $description: ref("description"),
        $extensions: { type: "object", properties: { [EXTENSION]: extension } },
        $deprecated: ref("deprecated"),
      },
    });
    if (ofShared.length > 0) {
      let alias = `alias-${type}`;
      if (ofMode.length > 0) {
        alias = `shared-alias-${type}`;
        defs[alias] = aliases([...ofShared]);
      }
      defs[`shared-token-${type}`] = token(alias);
    }
    if (ofMode.length > 0) defs[`mode-token-${type}`] = token(`alias-${type}`);
    // A component token may reference any global token of its type, in either mode; preferences
    // go on the global token it references.
    if (ofComponents) defs[`component-token-${type}`] = token(`alias-${type}`, false);
  }
  return defs;
}

function groupDefs(): JsonSchema {
  const names = { anyOf: [{ enum: GROUP_KEYS }, { pattern: NAME }] };
  const defs: JsonSchema = {
    "root-group": {
      description: `A DTCG group: tokens and groups under names of up to ${MAX_NAME} letters, digits, "-" or "_". $root, $extends and $ref are not supported.`,
      type: "object",
      propertyNames: names,
    },
    group: {
      type: "object",
      $ref: "#/$defs/root-group",
      dependentSchemas: { $type: ref("has-child"), $description: ref("has-child") },
    },
    "has-child": {
      description:
        'A group with $type or $description holds tokens or groups; a token keeps its value in "$value".',
      not: { type: "object", propertyNames: { pattern: "^\\$" } },
    },
    "empty-group": {
      description: "A group that holds no token of this theme: it changes nothing.",
      type: "object",
      $ref: "#/$defs/group",
      properties: {
        $type: ref("type"),
        $description: ref("description"),
        $extensions: ref("group-extensions"),
        $deprecated: ref("deprecated"),
      },
    },
  };
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    defs[`empty-group-${depth}`] = {
      type: "object",
      $ref: "#/$defs/empty-group",
      patternProperties: { [NAME]: depth < MAX_DEPTH ? ref(`empty-group-${depth + 1}`) : false },
    };
  }
  return defs;
}

/** "a", "a and b", "a, b and c". */
function inWords(items: string[]): string {
  return items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** The tokens whose value references a step of the role's palette. */
function seedUsers(set: TokenSet, role: string): string[] {
  const users = new Set<string>();
  for (const map of [set.shared, ...MODES.map((mode) => set.modes[mode])]) {
    for (const token of map.values()) {
      if (!aliasTarget(token.value)?.startsWith(`palette.${role}.`)) continue;
      users.add(token.path.startsWith(`color.${role}.`) ? `color.${role}.*` : token.path);
    }
  }
  return [...users];
}

/**
 * The JSON Schema of a theme file for these tokens (by default, the built-in theme's): every
 * token a theme can change, with its type, CSS variable and default value, so editors and agents
 * can complete and check a theme. It accepts the themes buildTheme accepts, except for the few
 * rules only the builder can check (listed in test/schema.test.ts).
 */
export function themeSchema(
  set: TokenSet = buildTheme().tokens,
  registry: ComponentRegistry = componentRegistry(),
): JsonSchema {
  const seeds = parseTheme(DEFAULT_THEME).colors;
  const componentTypes = new Set([...registry.tokens.values()].map((token) => token.type));
  const modeComponents = componentTokens(registry, true);
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: THEME_SCHEMA_ID,
    $comment: "Generated from the tokens by scripts/write-schema.ts: do not edit by hand.",
    title: "design-bedrock theme",
    description:
      "A theme names seed colors for the palettes and overrides existing tokens. Token values follow the Design Tokens Format Module 2025.10; the builder checks each value against its token's type.",
    type: "object",
    required: ["name"],
    additionalProperties: false,
    properties: {
      $schema: {
        description: "Address of this schema, so editors can check and complete the file.",
        type: "string",
      },
      name: {
        description: `Name of the theme, written in the header of the generated CSS and in tokens.json. 1 to ${MAX_THEME_NAME} characters with no line breaks, control characters or bidi controls.`,
        examples: ["Harbor", "Acme dark"],
        type: "string",
        $ref: "#/$defs/text",
        maxLength: MAX_THEME_NAME,
      },
      version: {
        description: "Version of the theme format. Only 1 exists.",
        const: 1,
      },
      colors: {
        description: `Seed colors as #rgb or #rrggbb. Each one gives its hue and chroma to a palette of ${PALETTE_STEPS.length} steps; the lightness of every step is fixed, so text stays readable with any seed. A role left out uses the built-in theme's seed.`,
        examples: [seeds],
        type: "object",
        additionalProperties: false,
        properties: Object.fromEntries(
          COLOR_ROLES.map((role) => {
            const users = seedUsers(set, role);
            const used = users.length > 0 ? `, used by ${inWords(users)}` : "";
            return [
              role,
              {
                description: `Seed of palette.${role}${used}.`,
                examples: [seeds[role]],
                $ref: "#/$defs/seed",
              },
            ];
          }),
        ),
      },
      tokens: {
        description:
          'Overrides of tokens that are the same in light and dark mode, as a DTCG group. Only existing tokens can be changed, and a new value must have the token\'s type: a literal or an alias such as "{radius.full}".',
        examples: [
          { control: { radius: { $value: "{radius.full}" } } },
          { font: { family: { sans: { $value: ["Inter", "sans-serif"] } } } },
        ],
        ...groupSchema(toTree(set.shared.values()), 0, "shared"),
      },
      modes: {
        description:
          "Overrides of the color tokens that change with the mode, one DTCG group for light and one for dark.",
        examples: [{ dark: { color: { text: { muted: { $value: "{palette.gray.400}" } } } } }],
        type: "object",
        additionalProperties: false,
        properties: Object.fromEntries(
          MODES.map((mode) => {
            const group = groupSchema(toTree(set.modes[mode].values()), 0, "mode");
            const properties = group.properties as Record<string, JsonSchema | false>;
            properties.components = {
              description: `Component colors in ${mode} mode, which win over the ones under "components" there.`,
              ...componentsSchema(modeComponents),
            };
            return [mode, { description: `Overrides in ${mode} mode.`, ...group }];
          }),
        ),
      },
      components: {
        description:
          'Values of the tokens components read before their fallback, per component, as DTCG groups: `--bd-<component>-<token>`. Only the tokens a component\'s spec declares, with their type: a literal or an alias of a global token such as "{radius.full}". The same in both modes; colors may also be set per mode under "modes". A token left out is not written, and the component uses its fallback.',
        examples: [
          { button: { radius: { $value: "{radius.full}" }, "font-weight": { $value: 600 } } },
        ],
        ...componentsSchema(componentTokens(registry, false)),
      },
      behavior: behaviorSchema(registry),
    },
    $defs: {
      seed: { type: "string", pattern: "^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$" },
      text: {
        description:
          "Text that is not blank, with no control characters (C0, C1), line or paragraph separators, bidi controls or unpaired surrogates. Lengths count code points.",
        type: "string",
        minLength: 1,
        allOf: [
          { type: "string", pattern: UNSAFE_PATTERN },
          { type: "string", pattern: "\\S" },
        ],
      },
      description: { type: "string", $ref: "#/$defs/text", maxLength: MAX_TEXT },
      deprecated: { anyOf: [{ type: "boolean" }, { $ref: "#/$defs/description" }] },
      type: { enum: [...TOKEN_TYPES] },
      "group-extensions": {
        description: `Data for other tools. design-bedrock's own (${EXTENSION}) goes on tokens.`,
        type: "object",
        properties: { [EXTENSION]: false },
      },
      ...groupDefs(),
      ...tokenDefs(set, componentTypes),
    },
  };
}
