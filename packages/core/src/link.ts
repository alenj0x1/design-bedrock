import type { link, OptionsOf } from "@design-bedrock/specs";
import { renderIcon } from "./icon.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type LinkOptions = OptionsOf<typeof link>;

/** Attributes a link passes through unchanged; a test keeps it equal to the spec's list. */
export const LINK_PASSTHROUGH = [
  "id",
  "title",
  "hreflang",
  "aria-label",
  "aria-describedby",
  "aria-current",
] as const;

export type LinkAttrs = Partial<Record<(typeof LINK_PASSTHROUGH)[number], string>>;

export const EXTERNAL_LABEL = "(opens in a new tab)";

export function linkAttrs(options: LinkOptions, extra?: LinkAttrs): Attrs {
  const attrs: Attrs = { class: "bd-link" };
  if (options.href) attrs.href = options.href;
  if (options.underline === "hover") attrs["data-bd-underline"] = "hover";
  if (options.external) {
    attrs.target = "_blank";
    attrs.rel = "noopener noreferrer";
  }
  return { ...attrs, ...passthrough(LINK_PASSTHROUGH, extra) };
}

/** A link; an external one ends with the external-link icon and a note for screen readers. */
export function renderLink<C = never>(
  options: LinkOptions,
  children: Child<C>[],
  extra?: LinkAttrs,
): VNode<C> {
  const content = [...children];
  if (options.external) {
    content.push(
      h<C>("span", { class: "bd-link__external" }, [
        renderIcon({ name: "external-link" }),
        // The space keeps the note a separate word in the accessible name.
        h("span", { class: "bd-sr-only" }, [` ${options.externalLabel || EXTERNAL_LABEL}`]),
      ]),
    );
  }
  return h<C>("a", linkAttrs(options, extra), content, "root");
}
