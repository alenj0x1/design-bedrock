import type { DocumentNode } from "@design-bedrock/specs";
import { createElement, Fragment, type ReactNode } from "react";
import { Button, type ButtonProps } from "./Button.ts";
import { Checkbox, type CheckboxProps } from "./Checkbox.ts";
import { Field, type FieldProps } from "./Field.ts";
import { Icon, type IconProps } from "./Icon.ts";
import { Radio, RadioGroup, type RadioGroupProps, type RadioProps } from "./RadioGroup.ts";
import { Option, type OptionProps, Select, type SelectProps } from "./Select.ts";
import { Switch, type SwitchProps } from "./Switch.ts";

type Props = Readonly<Record<string, string | number | boolean | null>>;

/**
 * The React component for each component of a screen document. A document's checked and value
 * are where the component starts, so they become defaultChecked and defaultValue.
 */
export const COMPONENTS: Record<string, (props: Props, children: ReactNode[]) => ReactNode> = {
  button: (props, children) => createElement(Button, props as ButtonProps, ...children),
  checkbox: ({ checked, ...props }, children) =>
    createElement(
      Checkbox,
      { ...props, defaultChecked: checked === true } as CheckboxProps,
      ...children,
    ),
  // A document's value is where the field starts: React's defaultValue.
  field: ({ value, ...props }) =>
    createElement(Field, {
      ...(props as FieldProps),
      ...(typeof value === "string" ? { defaultValue: value } : {}),
    }),
  icon: (props) => createElement(Icon, props as unknown as IconProps),
  option: (props) => createElement(Option, props as unknown as OptionProps),
  radio: (props, children) => createElement(Radio, props as unknown as RadioProps, ...children),
  "radio-group": ({ value, ...props }, children) =>
    createElement(
      RadioGroup,
      { ...props, defaultValue: typeof value === "string" ? value : null } as RadioGroupProps,
      ...children,
    ),
  select: (props, children) => createElement(Select, props as unknown as SelectProps, ...children),
  switch: ({ checked, ...props }, children) =>
    createElement(
      Switch,
      { ...props, defaultChecked: checked === true } as SwitchProps,
      ...children,
    ),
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
