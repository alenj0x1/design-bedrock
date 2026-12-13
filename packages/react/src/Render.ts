import type { DocumentNode } from "@design-bedrock/specs";
import { createElement, Fragment, type ReactNode } from "react";
import { Alert, type AlertProps } from "./Alert.ts";
import { Avatar, type AvatarProps } from "./Avatar.ts";
import { Badge, type BadgeProps } from "./Badge.ts";
import { Breadcrumbs, type BreadcrumbsProps } from "./Breadcrumbs.ts";
import { Button, type ButtonProps } from "./Button.ts";
import { Card, type CardProps } from "./Card.ts";
import { Checkbox, type CheckboxProps } from "./Checkbox.ts";
import { Dialog, DialogFooter, type DialogProps } from "./Dialog.ts";
import { Divider, type DividerProps } from "./Divider.ts";
import { Field, type FieldProps } from "./Field.ts";
import { Grid, type GridProps } from "./Grid.ts";
import { Heading, type HeadingProps } from "./Heading.ts";
import { Icon, type IconProps } from "./Icon.ts";
import { Kbd, type KbdProps } from "./Kbd.ts";
import { Link, type LinkProps } from "./Link.ts";
import { Menu, MenuItem, type MenuItemProps, type MenuProps, MenuSeparator } from "./Menu.ts";
import { Popover, type PopoverProps } from "./Popover.ts";
import { Progress, type ProgressProps } from "./Progress.ts";
import { Radio, RadioGroup, type RadioGroupProps, type RadioProps } from "./RadioGroup.ts";
import { Option, type OptionProps, Select, type SelectProps } from "./Select.ts";
import { Skeleton, type SkeletonProps } from "./Skeleton.ts";
import { Spinner, type SpinnerProps } from "./Spinner.ts";
import { Stack, type StackProps } from "./Stack.ts";
import { Switch, type SwitchProps } from "./Switch.ts";
import { TabPanel, type TabPanelProps, Tabs, type TabsProps } from "./Tabs.ts";
import { Text, type TextProps } from "./Text.ts";
import { Tooltip, type TooltipProps } from "./Tooltip.ts";

type Props = Readonly<Record<string, string | number | boolean | null>>;

/**
 * The React component for each component of a screen document. A document's checked and value
 * are where the component starts, so they become defaultChecked and defaultValue.
 */
export const COMPONENTS: Record<string, (props: Props, children: ReactNode[]) => ReactNode> = {
  alert: (props, children) => createElement(Alert, props as AlertProps, ...children),
  avatar: (props) => createElement(Avatar, props as unknown as AvatarProps),
  badge: (props, children) => createElement(Badge, props as BadgeProps, ...children),
  breadcrumbs: (props, children) =>
    createElement(Breadcrumbs, props as BreadcrumbsProps, ...children),
  button: (props, children) => createElement(Button, props as ButtonProps, ...children),
  card: (props, children) => createElement(Card, props as CardProps, ...children),
  checkbox: ({ checked, ...props }, children) =>
    createElement(
      Checkbox,
      { ...props, defaultChecked: checked === true } as CheckboxProps,
      ...children,
    ),
  dialog: (props, children) => createElement(Dialog, props as unknown as DialogProps, ...children),
  "dialog-footer": (_, children) => createElement(DialogFooter, null, ...children),
  divider: (props) => createElement(Divider, props as DividerProps),
  // A document's value is where the field starts: React's defaultValue.
  field: ({ value, ...props }) =>
    createElement(Field, {
      ...(props as FieldProps),
      ...(typeof value === "string" ? { defaultValue: value } : {}),
    }),
  grid: (props, children) => createElement(Grid, props as GridProps, ...children),
  heading: (props, children) => createElement(Heading, props as HeadingProps, ...children),
  icon: (props) => createElement(Icon, props as unknown as IconProps),
  kbd: (props, children) => createElement(Kbd, props as KbdProps, ...children),
  link: (props, children) => createElement(Link, props as unknown as LinkProps, ...children),
  menu: (props, children) => createElement(Menu, props as unknown as MenuProps, ...children),
  "menu-item": (props, children) => createElement(MenuItem, props as MenuItemProps, ...children),
  "menu-separator": () => createElement(MenuSeparator),
  option: (props) => createElement(Option, props as unknown as OptionProps),
  popover: (props, children) =>
    createElement(Popover, props as unknown as PopoverProps, ...children),
  progress: (props) => createElement(Progress, props as ProgressProps),
  radio: (props, children) => createElement(Radio, props as unknown as RadioProps, ...children),
  "radio-group": ({ value, ...props }, children) =>
    createElement(
      RadioGroup,
      { ...props, defaultValue: typeof value === "string" ? value : null } as RadioGroupProps,
      ...children,
    ),
  select: (props, children) => createElement(Select, props as unknown as SelectProps, ...children),
  skeleton: (props) => createElement(Skeleton, props as SkeletonProps),
  spinner: (props) => createElement(Spinner, props as SpinnerProps),
  stack: (props, children) => createElement(Stack, props as StackProps, ...children),
  switch: ({ checked, ...props }, children) =>
    createElement(
      Switch,
      { ...props, defaultChecked: checked === true } as SwitchProps,
      ...children,
    ),
  "tab-panel": (props, children) =>
    createElement(TabPanel, props as unknown as TabPanelProps, ...children),
  // A document's value is where the tabs start: uncontrolled, so they still switch.
  tabs: (props, children) => {
    const { value, ...rest } = props;
    const tabsProps = typeof value === "string" ? { ...rest, defaultValue: value } : rest;
    return createElement(Tabs, tabsProps as unknown as TabsProps, ...children);
  },
  text: (props, children) => createElement(Text, props as TextProps, ...children),
  tooltip: (props, children) =>
    createElement(Tooltip, props as unknown as TooltipProps, children[0]),
};

/**
 * Renders a node of a screen document. The node must be valid: pass untrusted documents
 * through parseDocument from @design-bedrock/specs first.
 */
export function Render(props: { node: DocumentNode }): ReactNode {
  return renderNode(props.node);
}

function renderNode(node: DocumentNode, key?: number): ReactNode {
  if (typeof node === "string") return node;
  const render = COMPONENTS[node.component];
  if (!render) throw new Error(`No component for ${JSON.stringify(node.component)}`);
  const children = (node.children ?? []).map((child, i) => renderNode(child, i));
  const element = render(node.props ?? {}, children);
  return key === undefined ? element : createElement(Fragment, { key }, element);
}
