import type { FontCategory, WebFont } from "../fonts/catalog.ts";
import { type FontRole, type FontStack, SYSTEM_FONTS, webFontsFor } from "./theme-doc.ts";

// What the typeface picker lists and how its keyboard moves. Pure, so it is tested alone.

export type FontGroupKey = FontCategory | "system";

export type FontChoice =
  | { kind: "system"; id: FontStack }
  | { kind: "web"; id: string; font: WebFont };

export interface FontGroup {
  key: FontGroupKey;
  choices: FontChoice[];
}

const ORDER: readonly FontGroupKey[] = ["sans", "serif", "mono", "rounded", "system"];

/** Every choice of a role, grouped by category, with the installed-font stacks last. */
export function fontGroups(role: FontRole): FontGroup[] {
  const web = webFontsFor(role);
  return ORDER.map((key) => ({
    key,
    choices:
      key === "system"
        ? SYSTEM_FONTS[role].map((id): FontChoice => ({ kind: "system", id }))
        : web
            .filter((font) => font.category === key)
            .map((font): FontChoice => ({ kind: "web", id: font.id, font })),
  })).filter((group) => group.choices.length > 0);
}

/** Lower case without accents, so "geometrica" finds "Geométrica". */
function fold(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** The groups whose choices' shown names contain the query; empty groups are left out. */
export function filterGroups(
  groups: readonly FontGroup[],
  query: string,
  nameOf: (choice: FontChoice) => string,
): FontGroup[] {
  const wanted = fold(query);
  if (!wanted) return [...groups];
  return groups
    .map((group) => ({
      key: group.key,
      choices: group.choices.filter((choice) => fold(nameOf(choice)).includes(wanted)),
    }))
    .filter((group) => group.choices.length > 0);
}

/** The choice a key moves to in a list of ids; null when the key does not move. */
export function moveActive(
  ids: readonly string[],
  active: string | null,
  key: string,
): string | null {
  if (ids.length === 0) return null;
  const index = active === null ? -1 : ids.indexOf(active);
  switch (key) {
    case "ArrowDown":
      return ids[index < 0 ? 0 : Math.min(ids.length - 1, index + 1)] ?? null;
    case "ArrowUp":
      return ids[index < 0 ? ids.length - 1 : Math.max(0, index - 1)] ?? null;
    case "Home":
      return ids[0] ?? null;
    case "End":
      return ids[ids.length - 1] ?? null;
    default:
      return null;
  }
}
