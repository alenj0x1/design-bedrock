import { button } from "./components/button.spec.ts";
import { checkbox } from "./components/checkbox.spec.ts";
import { field } from "./components/field.spec.ts";
import { ICON_NAMES, icon } from "./components/icon.spec.ts";
import { option } from "./components/option.spec.ts";
import { radio } from "./components/radio.spec.ts";
import { radioGroup } from "./components/radio-group.spec.ts";
import { select } from "./components/select.spec.ts";
import { switchSpec } from "./components/switch.spec.ts";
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
export { button, checkbox, field, ICON_NAMES, icon, option, radio, radioGroup, select, switchSpec };

/** Every component spec, sorted by name. */
export const SPECS: readonly ComponentSpec[] = [
  button,
  checkbox,
  field,
  icon,
  option,
  radio,
  radioGroup,
  select,
  switchSpec,
].sort((a, b) => (a.name < b.name ? -1 : 1));

/** The spec of a component, or undefined. */
export function getSpec(name: string): ComponentSpec | undefined {
  return SPECS.find((spec) => spec.name === name);
}
