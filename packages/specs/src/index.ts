import { button } from "./components/button.spec.ts";
import { field } from "./components/field.spec.ts";
import { ICON_NAMES, icon } from "./components/icon.spec.ts";
import type { ComponentSpec } from "./types.ts";

export {
  DOCUMENT_LIMITS,
  DocumentError,
  parseDocument,
  parseNode,
  quoted,
  type ScreenDocument,
} from "./document.ts";
export * from "./types.ts";
export { button, field, ICON_NAMES, icon };

/** Every component spec, sorted by name. */
export const SPECS: readonly ComponentSpec[] = [button, field, icon].sort((a, b) =>
  a.name < b.name ? -1 : 1,
);

/** The spec of a component, or undefined. */
export function getSpec(name: string): ComponentSpec | undefined {
  return SPECS.find((spec) => spec.name === name);
}
