import { type Child, isVNode, type VNode } from "@design-bedrock/core";
import { createElement, type ReactNode } from "react";

/** HTML attribute names that React spells differently. */
const PROPS: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  readonly: "readOnly",
  maxlength: "maxLength",
  minlength: "minLength",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  inputmode: "inputMode",
  enterkeyhint: "enterKeyHint",
  spellcheck: "spellCheck",
  novalidate: "noValidate",
  popovertarget: "popoverTarget",
  popovertargetaction: "popoverTargetAction",
  formnovalidate: "formNoValidate",
  autocapitalize: "autoCapitalize",
  colspan: "colSpan",
  rowspan: "rowSpan",
  srcset: "srcSet",
  crossorigin: "crossOrigin",
};
/** Attributes whose presence is the value: React wants true. */
const BOOLEANS = new Set([
  "disabled",
  "required",
  "readonly",
  "checked",
  "multiple",
  "hidden",
  "open",
  "novalidate",
  "autofocus",
  "inert",
  "selected",
  "formnovalidate",
]);

export type PartProps = Record<string, Record<string, unknown>>;

/** React elements for a component tree; `parts` adds handlers and refs to named parts. */
export function toReact(node: Child<ReactNode>, parts: PartProps = {}, key?: number): ReactNode {
  if (!isVNode(node)) return node;
  const vnode = node as VNode<ReactNode>;
  const props: Record<string, unknown> = key === undefined ? {} : { key };
  for (const [name, value] of Object.entries(vnode.attrs)) {
    const prop = PROPS[name] ?? name;
    props[prop] = BOOLEANS.has(name) ? true : value;
  }
  if (vnode.part) Object.assign(props, parts[vnode.part]);
  const children = vnode.children.map((child, i) =>
    isVNode(child) ? toReact(child, parts, i) : child,
  );
  return createElement(vnode.tag, props, ...children);
}
