import { alert } from "./components/alert.spec.ts";
import { PLACEMENTS } from "./components/anchored.ts";
import { avatar } from "./components/avatar.spec.ts";
import { badge } from "./components/badge.spec.ts";
import { breadcrumbs } from "./components/breadcrumbs.spec.ts";
import { button } from "./components/button.spec.ts";
import { card } from "./components/card.spec.ts";
import { checkbox } from "./components/checkbox.spec.ts";
import { dialog, dialogFooter } from "./components/dialog.spec.ts";
import { divider } from "./components/divider.spec.ts";
import { field } from "./components/field.spec.ts";
import { grid } from "./components/grid.spec.ts";
import { heading } from "./components/heading.spec.ts";
import { ICON_NAMES, icon } from "./components/icon.spec.ts";
import { kbd } from "./components/kbd.spec.ts";
import { link } from "./components/link.spec.ts";
import { menu, menuItem, menuSeparator } from "./components/menu.spec.ts";
import { option } from "./components/option.spec.ts";
import { popover } from "./components/popover.spec.ts";
import { progress } from "./components/progress.spec.ts";
import { radio } from "./components/radio.spec.ts";
import { radioGroup } from "./components/radio-group.spec.ts";
import { select } from "./components/select.spec.ts";
import { skeleton } from "./components/skeleton.spec.ts";
import { spinner } from "./components/spinner.spec.ts";
import { SPACE_STEPS, stack } from "./components/stack.spec.ts";
import { switchSpec } from "./components/switch.spec.ts";
import { tabPanel } from "./components/tab-panel.spec.ts";
import { tabs } from "./components/tabs.spec.ts";
import { text } from "./components/text.spec.ts";
import { tooltip } from "./components/tooltip.spec.ts";
import type { ComponentSpec } from "./types.ts";

export {
  DOCUMENT_LIMITS,
  DocumentError,
  parseDocument,
  parseNode,
  quoted,
  type ScreenDocument,
} from "./document.ts";
export { DOCUMENT_SCHEMA_ID, documentSchema } from "./schema.ts";
export * from "./types.ts";
export {
  alert,
  avatar,
  badge,
  breadcrumbs,
  button,
  card,
  checkbox,
  dialog,
  dialogFooter,
  divider,
  field,
  grid,
  heading,
  ICON_NAMES,
  icon,
  kbd,
  link,
  menu,
  menuItem,
  menuSeparator,
  option,
  PLACEMENTS,
  popover,
  progress,
  radio,
  radioGroup,
  SPACE_STEPS,
  select,
  skeleton,
  spinner,
  stack,
  switchSpec,
  tabPanel,
  tabs,
  text,
  tooltip,
};

/** Every component spec, sorted by name. */
export const SPECS: readonly ComponentSpec[] = [
  alert,
  avatar,
  badge,
  button,
  checkbox,
  dialog,
  dialogFooter,
  field,
  icon,
  kbd,
  menu,
  menuItem,
  menuSeparator,
  option,
  popover,
  progress,
  radio,
  radioGroup,
  select,
  skeleton,
  spinner,
  switchSpec,
  breadcrumbs,
  card,
  divider,
  grid,
  heading,
  link,
  stack,
  tabPanel,
  tabs,
  text,
  tooltip,
].sort((a, b) => (a.name < b.name ? -1 : 1));

/** The spec of a component, or undefined. */
export function getSpec(name: string): ComponentSpec | undefined {
  return SPECS.find((spec) => spec.name === name);
}
