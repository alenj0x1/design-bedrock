import { announce, type ButtonAttrs, type ButtonOptions, renderButton } from "@design-bedrock/core";
import { type MouseEvent, type ReactNode, type Ref, useEffect, useRef } from "react";
import { toReact } from "./to-react.ts";

export type ButtonProps = ButtonOptions &
  ButtonAttrs & {
    children?: ReactNode;
    onClick?: (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void;
    /** A toggle was activated: `pressed` is the value it asks for. */
    onPressedChange?: (pressed: boolean) => void;
    ref?: Ref<HTMLButtonElement | HTMLAnchorElement>;
  };

/** A native <button>, or <a> with as="a", with the design-bedrock look and behavior. */
export function Button(props: ButtonProps): ReactNode {
  const { children, onClick, onPressedChange, ref, ...rest } = props;
  const loading = rest.loading === true;
  const wasLoading = useRef(loading);

  useEffect(() => {
    if (loading && !wasLoading.current) announce(rest.loadingLabel ?? "Loading");
    wasLoading.current = loading;
  }, [loading, rest.loadingLabel]);

  const handleClick = (event: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    if (event.currentTarget.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    if (typeof rest.pressed === "boolean" && !event.defaultPrevented) {
      onPressedChange?.(!rest.pressed);
    }
  };

  const tree = renderButton<ReactNode>(rest, childList(children), rest);
  return toReact(tree, { root: { onClick: handleClick, ref } });
}

function childList(children: ReactNode): ReactNode[] {
  if (children === undefined || children === null || children === false) return [];
  return Array.isArray(children) ? children : [children];
}
