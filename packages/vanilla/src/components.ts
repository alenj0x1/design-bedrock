import {
  type AlertOptions,
  type AvatarOptions,
  type BadgeOptions,
  type BreadcrumbsOptions,
  type ButtonOptions,
  type CardOptions,
  type CheckboxOptions,
  type Child,
  createId,
  type DialogOptions,
  type DividerOptions,
  type FieldOptions,
  type GridOptions,
  type HeadingOptions,
  type IconName,
  isDialogFooter,
  isVNode,
  type LinkOptions,
  type MenuItemOptions,
  type MenuOptions,
  needsId,
  type OptionOptions,
  type PopoverOptions,
  type ProgressOptions,
  type RadioGroupOptions,
  type RadioOptions,
  renderAlert,
  renderAvatar,
  renderBadge,
  renderBreadcrumbs,
  renderButton,
  renderCard,
  renderCheckbox,
  renderDialog,
  renderDialogFooter,
  renderDivider,
  renderField,
  renderGrid,
  renderHeading,
  renderIcon,
  renderKbd,
  renderLink,
  renderMenu,
  renderMenuItem,
  renderMenuSeparator,
  renderOption,
  renderPopover,
  renderProgress,
  renderRadio,
  renderRadioGroup,
  renderSelect,
  renderSkeleton,
  renderSpinner,
  renderStack,
  renderSwitch,
  renderTabPanel,
  renderTabs,
  renderText,
  renderTooltip,
  type SelectOptions,
  type SkeletonOptions,
  type SpinnerOptions,
  type StackOptions,
  type SwitchOptions,
  type TabPanelOptions,
  type TabsOptions,
  type TextOptions,
  type TooltipOptions,
  type VNode,
} from "@design-bedrock/core";
import type { DocumentNode } from "@design-bedrock/specs";

type Props = Readonly<Record<string, string | number | boolean | null>>;
type Strings = Record<string, string>;

/** Option values of a document node, typed for a core render function. */
const options = <T>(props: Props) => props as unknown as T;

/** Passthrough attributes of a document node: only its text values. */
function strings(props: Props): Strings {
  const out: Strings = {};
  for (const [key, value] of Object.entries(props)) if (typeof value === "string") out[key] = value;
  return out;
}

/** Passthrough attributes with an id created when the component needs one and has none. */
function withId(props: Props, needed: boolean, prefix: string): Strings {
  const attrs = strings(props);
  if (needed && !attrs.id) attrs.id = createId(prefix);
  return attrs;
}

const hints = (props: Props) =>
  needsId({
    description: typeof props.description === "string" ? props.description : null,
    error: typeof props.error === "string" ? props.error : null,
  });

/**
 * How each component of a screen document becomes DOM: its props, its children already
 * rendered, and its children as document nodes (tabs reads the labels of its panels there).
 */
export const RENDERERS: Record<
  string,
  (props: Props, children: Child[], nodes: readonly DocumentNode[]) => VNode
> = {
  alert: (props, children) => renderAlert(options<AlertOptions>(props), children, strings(props)),
  avatar: (props) => renderAvatar(options<AvatarOptions>(props), strings(props)),
  badge: (props, children) => renderBadge(options<BadgeOptions>(props), children, strings(props)),
  breadcrumbs: (props, children) =>
    renderBreadcrumbs(options<BreadcrumbsOptions>(props), children, strings(props)),
  button: (props, children) =>
    renderButton(options<ButtonOptions>(props), children, strings(props)),
  card: (props, children) => renderCard(options<CardOptions>(props), children, strings(props)),
  checkbox: (props, children) =>
    renderCheckbox(
      options<CheckboxOptions>(props),
      children,
      withId(props, hints(props), "bd-checkbox"),
    ),
  dialog: (props, children) =>
    renderDialog(
      options<DialogOptions>(props),
      children.filter((child) => !isDialogFooter(child)),
      strings(props),
      children.find(isDialogFooter),
    ),
  "dialog-footer": (_, children) => renderDialogFooter(children),
  divider: (props) => renderDivider(options<DividerOptions>(props), strings(props)),
  field: (props) => {
    const attrs = strings(props);
    return renderField(options<FieldOptions>(props), { ...attrs, id: attrs.id ?? createId() });
  },
  grid: (props, children) => renderGrid(options<GridOptions>(props), children, strings(props)),
  heading: (props, children) =>
    renderHeading(options<HeadingOptions>(props), children, strings(props)),
  icon: (props) =>
    renderIcon({
      name: props.name as IconName,
      label: typeof props.label === "string" ? props.label : null,
      ...(typeof props.id === "string" ? { id: props.id } : {}),
    }),
  kbd: (props, children) => renderKbd(children, strings(props)),
  link: (props, children) => renderLink(options<LinkOptions>(props), children, strings(props)),
  menu: (props, children) => renderMenu(options<MenuOptions>(props), children, strings(props)),
  "menu-item": (props, children) =>
    renderMenuItem(options<MenuItemOptions>(props), children, strings(props)),
  "menu-separator": () => renderMenuSeparator(),
  option: (props) => renderOption(options<OptionOptions>(props)),
  popover: (props, children) =>
    renderPopover(options<PopoverOptions>(props), children, strings(props)),
  progress: (props) => renderProgress(options<ProgressOptions>(props), strings(props)),
  radio: (props, children) =>
    renderRadio(options<RadioOptions>(props), children, withId(props, hints(props), "bd-radio")),
  "radio-group": (props, children) =>
    renderRadioGroup(
      options<RadioGroupOptions>(props),
      children,
      withId(props, hints(props), "bd-radio-group"),
    ),
  select: (props, children) =>
    renderSelect(options<SelectOptions>(props), children, withId(props, true, "bd-select")),
  skeleton: (props) => renderSkeleton(options<SkeletonOptions>(props), strings(props)),
  spinner: (props) => renderSpinner(options<SpinnerOptions>(props), strings(props)),
  stack: (props, children) => renderStack(options<StackOptions>(props), children, strings(props)),
  switch: (props, children) =>
    renderSwitch(options<SwitchOptions>(props), children, withId(props, hints(props), "bd-switch")),
  "tab-panel": (props, children) => renderTabPanel(options<TabPanelOptions>(props), children),
  tabs: (props, children, nodes) => {
    const panels = children.map((child, i) => {
      const node = nodes[i];
      const panel = typeof node === "object" ? options<TabPanelOptions>(node.props ?? {}) : {};
      return { ...panel, children: isVNode(child) ? child.children : [child] };
    });
    const extra = strings(props);
    return renderTabs(options<TabsOptions>(props), panels, extra.id ?? createId("bd-tabs"), extra);
  },
  text: (props, children) => renderText(options<TextOptions>(props), children, strings(props)),
  tooltip: (props, children) =>
    renderTooltip(options<TooltipOptions>(props), children, strings(props)),
};
