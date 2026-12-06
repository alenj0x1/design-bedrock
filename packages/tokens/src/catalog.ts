import { hasControlCharacters, type TokenType } from "./dtcg.ts";
import type { TokensJson } from "./json.ts";

/** A token as a person or an agent looks it up: its CSS variable, type and final values. */
export interface CatalogEntry {
  path: string;
  css: string;
  type: TokenType;
  /** The value of a token that is the same in light and dark mode. */
  value?: string;
  /** The values of a color that changes with the mode. */
  light?: string;
  dark?: string;
  description?: string;
}

export interface CatalogOptions {
  /** Only the tokens at this path or under it, such as "color.text". */
  prefix?: string;
  /** Characters per line (default 100). Descriptions are cut to fit, or left out. */
  width?: number;
}

const paths = new Intl.Collator("en", { numeric: true });
const byPath = (a: CatalogEntry, b: CatalogEntry) => paths.compare(a.path, b.path);

/** Lists every token of a build, sorted by path. */
export function tokenCatalog(json: TokensJson): CatalogEntry[] {
  return Object.entries(json.tokens)
    .map(([path, token]) => {
      const entry: CatalogEntry = { path, css: token.css, type: token.type };
      if ("value" in token) entry.value = token.value;
      else {
        entry.light = token.light;
        entry.dark = token.dark;
      }
      if (token.description) entry.description = token.description;
      return entry;
    })
    .sort(byPath);
}

const GAP = "  ";
const MAX_VALUE = 40;
const MIN_DESCRIPTION = 12;

const width = (text: string) => [...text].length;

/** Shortens text to `size` characters, ending it with "…" when it was longer. */
function cut(text: string, size: number): string {
  const characters = [...text];
  return characters.length <= size
    ? text
    : `${characters
        .slice(0, size - 1)
        .join("")
        .trimEnd()}…`;
}

/** Control and bidi characters would move the cursor or reorder the line in a terminal. */
function printable(text: string): string {
  if (!hasControlCharacters(text)) return text;
  return [...text].map((c) => (hasControlCharacters(c) ? "?" : c)).join("");
}

/**
 * Writes the catalog as aligned columns for a terminal: CSS variable, type, value (light and
 * dark for a mode color) and description. Long values and descriptions are cut to fit.
 */
export function formatCatalog(
  entries: readonly CatalogEntry[],
  options: CatalogOptions = {},
): string {
  const prefix = (options.prefix ?? "").replace(/\.+$/, "");
  const shown = prefix
    ? entries.filter((e) => e.path === prefix || e.path.startsWith(`${prefix}.`))
    : entries;
  if (shown.length === 0) return "";
  const modes = shown.some((e) => e.value === undefined);
  const rows = [
    ["Variable", "Type", modes ? "Value (light / dark)" : "Value", "Description"],
    ...shown.map((e) =>
      [e.css, e.type, e.value ?? `${e.light} / ${e.dark}`, e.description ?? ""].map(printable),
    ),
  ];
  const column = (i: number) => Math.max(...rows.map((row) => width(row[i] ?? "")));
  const sizes = [column(0), column(1), Math.min(column(2), MAX_VALUE)];
  const used = sizes.reduce((sum, size) => sum + size + GAP.length, 0);
  const room = (options.width ?? 100) - used;
  const described = room >= MIN_DESCRIPTION && shown.some((e) => e.description);
  return rows
    .map((row) => {
      const cells = sizes.map((size, i) => {
        const text = cut(row[i] ?? "", size);
        return text + " ".repeat(size - width(text));
      });
      if (described) cells.push(cut(row[3] ?? "", room));
      return cells.join(GAP).trimEnd();
    })
    .join("\n");
}
