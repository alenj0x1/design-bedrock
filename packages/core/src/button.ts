import type { button, OptionsOf } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type ButtonOptions = OptionsOf<typeof button>;

/** Attributes a button passes through unchanged; a test keeps it equal to the spec's list. */
export const BUTTON_PASSTHROUGH = [
  "id",
  "name",
  "value",
  "form",
  "title",
  "target",
  "rel",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-haspopup",
  "aria-expanded",
  "aria-controls",
  "commandfor",
  "command",
  "popovertarget",
  "popovertargetaction",
] as const;

export type ButtonAttrs = Partial<Record<(typeof BUTTON_PASSTHROUGH)[number], string>>;

/** The attributes of a button's root element; an option at its default writes nothing. */
export function buttonAttrs(options: ButtonOptions, extra?: ButtonAttrs): Attrs {
  const link = options.as === "a";
  const attrs: Attrs = { class: "bd-button" };
  if (link) {
    if (options.href) attrs.href = options.href;
  } else {
    attrs.type = options.type ?? "button";
  }
  if (options.variant && options.variant !== "outline") attrs["data-bd-variant"] = options.variant;
  if (options.tone && options.tone !== "neutral") attrs["data-bd-tone"] = options.tone;
  if (options.size) attrs["data-bd-size"] = options.size;
  if (options.fullWidth) attrs["data-bd-full-width"] = "";
  if (options.loading) {
    attrs["data-bd-loading"] = "";
    attrs["aria-disabled"] = "true";
  } else if (options.disabled && !link) {
    if (options.focusableWhenDisabled) attrs["aria-disabled"] = "true";
    else attrs.disabled = "";
  }
  if (typeof options.pressed === "boolean") attrs["aria-pressed"] = String(options.pressed);
  return { ...attrs, ...passthrough(BUTTON_PASSTHROUGH, extra) };
}

export function renderButton<C = never>(
  options: ButtonOptions,
  children: Child<C>[],
  extra?: ButtonAttrs,
): VNode<C> {
  return h(options.as === "a" ? "a" : "button", buttonAttrs(options, extra), children, "root");
}

/** A click that the button must ignore: it is loading, or disabled but still focusable. */
export function isInert(element: Element): boolean {
  return element.getAttribute("aria-disabled") === "true";
}
