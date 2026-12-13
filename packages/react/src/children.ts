import { Children, Fragment, isValidElement, type ReactNode } from "react";

/** Children as a list, for a core render function. */
export function childList(children: ReactNode): ReactNode[] {
  if (children === undefined || children === null || children === false) return [];
  return Array.isArray(children) ? children : [children];
}

/** Children without fragments, arrays or empty values: what a component reads to find its parts. */
export function flatten(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === "boolean") return;
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      out.push(...flatten(child.props.children));
    } else {
      out.push(child);
    }
  });
  return out;
}
