import {
  type BreadcrumbsAttrs,
  type BreadcrumbsOptions,
  renderBreadcrumbs,
} from "@design-bedrock/core";
import { cloneElement, isValidElement, type ReactNode, type Ref } from "react";
import { flatten } from "./children.ts";
import { Link, type LinkProps } from "./Link.ts";
import { toReact } from "./to-react.ts";

export type BreadcrumbsProps = BreadcrumbsOptions &
  BreadcrumbsAttrs & { children?: ReactNode; ref?: Ref<HTMLElement> };

/** A breadcrumb trail of Link children; the last one (a Link or text) is the current page. */
export function Breadcrumbs(props: BreadcrumbsProps): ReactNode {
  const { children, ref, ...rest } = props;
  const items = flatten(children);
  const last = items.at(-1);
  if (
    isValidElement<LinkProps>(last) &&
    last.type === Link &&
    last.props["aria-current"] === undefined
  ) {
    items[items.length - 1] = cloneElement(last, { "aria-current": "page" });
  }
  return toReact(renderBreadcrumbs<ReactNode>(rest, items, rest), { root: { ref } });
}
