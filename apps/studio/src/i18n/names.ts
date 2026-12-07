import { nameParts } from "../state/inventory.ts";
import type { Messages } from "./en.ts";
import { format } from "./index.ts";

// Token paths in words, for the Tokens and Contrast views. A path the dictionaries do not know
// keeps its own words, so a new token shows up named rather than missing.

const ROLE_COLOR = /^color\.(accent|danger|warning|success|neutral)\.([\w-]+)$/;

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** The name of a token as a label, such as "Secondary text" or "Medium · side padding". */
export function tokenName(path: string, t: Messages): string {
  const role = ROLE_COLOR.exec(path);
  if (role) {
    const slot = t.slots[role[2] as keyof Messages["slots"]];
    if (slot)
      return capitalize(
        format(slot, { role: t.roleWords[role[1] as keyof Messages["roleWords"]] }),
      );
  }
  const color = t.colorNames[path.replace(/^color\./, "") as keyof Messages["colorNames"]];
  if (path.startsWith("color.") && color) return color;
  const words = nameParts(path).map((part) => t.parts[part as keyof Messages["parts"]] ?? part);
  return capitalize(words.join(" · "));
}

/** A background as the object of "on …", such as "cards" or "the soft accent background". */
export function placeName(path: string, t: Messages): string {
  const role = ROLE_COLOR.exec(path);
  if (role) {
    const slot = t.slotPlaces[role[2] as keyof Messages["slotPlaces"]];
    if (slot) return format(slot, { role: t.roleWords[role[1] as keyof Messages["roleWords"]] });
  }
  const place = t.places[path.replace(/^color\./, "") as keyof Messages["places"]];
  return place ?? tokenName(path, t).toLocaleLowerCase();
}

export function paletteName(family: string, t: Messages): string {
  const word = t.roleWords[family as keyof Messages["roleWords"]];
  return capitalize(word ?? family);
}
