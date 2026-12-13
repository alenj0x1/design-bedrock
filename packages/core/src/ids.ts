let counter = 0;

/** A new id for elements that refer to each other (labels, descriptions, popups). */
export function createId(prefix = "bd"): string {
  counter += 1;
  return `${prefix}-${counter.toString(36)}`;
}

/** An id turned into a dashed ident for anchor-name: anything outside [A-Za-z0-9_-] becomes _. */
export function toIdent(id: string): string {
  return `--bd-${id.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}
