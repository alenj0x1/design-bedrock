import {
  type MenuAttrs,
  type MenuItemAttrs,
  type MenuItemOptions,
  type MenuOptions,
  mountMenu,
  renderMenu,
  renderMenuItem,
  renderMenuSeparator,
} from "@design-bedrock/core";
import { type MouseEvent, type ReactNode, type Ref, useId } from "react";
import { type OpenProps, useOverlay } from "./overlay.ts";
import { childList } from "./shared.ts";
import { toReact } from "./to-react.ts";

export type MenuProps = Omit<MenuOptions, "open"> &
  MenuAttrs &
  OpenProps & {
    /** MenuItem and MenuSeparator elements. */
    children?: ReactNode;
    ref?: Ref<HTMLDivElement>;
  };

/** A menu button and its list of actions (WAI-ARIA APG menu button). */
export function Menu(props: MenuProps): ReactNode {
  const { children, open: _open, defaultOpen, onOpenChange, ref, id, ...options } = props;
  const generated = useId();
  const overlay = useOverlay(
    props,
    (host, change) => mountMenu(host, { onOpenChange: change, manageChecked: false }),
    [options.placement],
  );
  const tree = renderMenu<ReactNode>({ ...options, open: overlay.open }, childList(children), {
    id: id ?? generated,
  });
  return toReact(tree, { host: { ref: overlay.host }, root: { ref } });
}

export type MenuItemProps = MenuItemOptions &
  MenuItemAttrs & {
    children?: ReactNode;
    /** The item was activated. Call event.preventDefault() to keep the menu open. */
    onSelect?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
    /** A checkbox or radio item asks for this checked value. */
    onCheckedChange?: (checked: boolean) => void;
    ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
  };

export function MenuItem(props: MenuItemProps): ReactNode {
  const { children, onSelect, onCheckedChange, ref, ...rest } = props;
  const handleClick = (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    if (rest.disabled) {
      event.preventDefault();
      return;
    }
    onSelect?.(event);
    if (rest.kind === "checkbox") onCheckedChange?.(!rest.checked);
    if (rest.kind === "radio") onCheckedChange?.(true);
  };
  const tree = renderMenuItem<ReactNode>(rest, childList(children), rest);
  return toReact(tree, { root: { onClick: handleClick, ref } });
}

export function MenuSeparator(): ReactNode {
  return toReact(renderMenuSeparator());
}
