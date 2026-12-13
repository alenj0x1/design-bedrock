import type { ComponentTokenJson, ThemeBehavior } from "./components.ts";
import { cssValue, cssVar } from "./css.ts";
import { aliasTarget, type TokenType } from "./dtcg.ts";
import type { ResolvedSet, TokenSet } from "./token-set.ts";

export interface SharedTokenJson {
  type: TokenType;
  css: string;
  value: string;
  alias?: string;
  description?: string;
}

export interface ModeTokenJson {
  type: TokenType;
  css: string;
  light: string;
  dark: string;
  alias?: { light?: string; dark?: string };
  description?: string;
}

/** Every token with its CSS name and final values: what a tool or an agent needs to use it. */
export interface TokensJson {
  name: string;
  tokens: Record<string, SharedTokenJson | ModeTokenJson>;
  /** The component tokens the theme sets, by component and token name. */
  components: Record<string, Record<string, ComponentTokenJson>>;
  /** The component options whose default the theme changes, by component. */
  behavior: ThemeBehavior;
}

const UNSAFE_IN_HTML = /[<>&\u2028\u2029]/g;

/**
 * Writes JSON that can also be inlined in an HTML script element: `<`, `>` and `&` are escaped
 * so text in a value cannot close the element, and U+2028 and U+2029 so older JavaScript
 * parsers read it too. These characters only occur inside JSON strings, where the escapes
 * read back as the same text.
 */
export function stringifyJson(value: unknown): string {
  const json = JSON.stringify(value, null, 2).replace(
    UNSAFE_IN_HTML,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  return `${json}\n`;
}

export function toJson(
  set: TokenSet,
  resolved: ResolvedSet,
  name: string,
  components: Pick<TokensJson, "components" | "behavior"> = { components: {}, behavior: {} },
): TokensJson {
  const tokens: TokensJson["tokens"] = {};
  const final = (mode: "light" | "dark", path: string) => {
    const token = resolved[mode].get(path);
    if (!token) throw new Error(`unresolved token ${path}`);
    return cssValue(token.type, token.value);
  };
  for (const [path, token] of set.shared) {
    const alias = aliasTarget(token.value);
    tokens[path] = {
      type: token.type,
      css: cssVar(path),
      value: final("light", path),
      ...(alias ? { alias } : {}),
      ...(token.description ? { description: token.description } : {}),
    };
  }
  for (const [path, light] of set.modes.light) {
    const dark = set.modes.dark.get(path);
    const lightAlias = aliasTarget(light.value);
    const darkAlias = aliasTarget(dark?.value);
    tokens[path] = {
      type: light.type,
      css: cssVar(path),
      light: final("light", path),
      dark: final("dark", path),
      ...(lightAlias || darkAlias
        ? {
            alias: {
              ...(lightAlias ? { light: lightAlias } : {}),
              ...(darkAlias ? { dark: darkAlias } : {}),
            },
          }
        : {}),
      ...(light.description ? { description: light.description } : {}),
    };
  }
  return { name, tokens, components: components.components, behavior: components.behavior };
}
