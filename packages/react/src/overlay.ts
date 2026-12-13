import type { OpenChangeHandler, OverlayController } from "@design-bedrock/core";
import {
  type DependencyList,
  Fragment,
  isValidElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const useIsomorphicLayoutEffect = typeof document !== "undefined" ? useLayoutEffect : useEffect;

/** Open state props shared by Dialog, Popover, Menu and Tooltip. */
export interface OpenProps {
  /** Controlled: the overlay is open while this is true. Pair it with onOpenChange. */
  open?: boolean;
  /** Uncontrolled: open on the first render. */
  defaultOpen?: boolean;
  /** The person opened or closed it: `reason` says how (trigger, escape, outside…). */
  onOpenChange?: OpenChangeHandler;
}

export interface Overlay {
  open: boolean;
  /** The open state of the first render, for the server's HTML. */
  initialOpen: boolean;
  host: RefObject<HTMLElement | null>;
}

/**
 * Controlled or uncontrolled open state, and a core mount function run on the host element in
 * an effect (so the server never touches the DOM), mounted again when `deps` change.
 */
export function useOverlay(
  props: OpenProps,
  mount: (host: HTMLElement, onOpenChange: OpenChangeHandler) => OverlayController,
  deps: DependencyList,
): Overlay {
  const [uncontrolled, setUncontrolled] = useState(props.defaultOpen === true);
  const controlled = props.open !== undefined;
  const open = controlled ? props.open === true : uncontrolled;
  const initialOpen = useRef(open).current;
  const host = useRef<HTMLElement>(null);
  const controller = useRef<OverlayController | null>(null);
  const latest = useRef({ controlled, onOpenChange: props.onOpenChange });
  // A change the person made renders again, so the effect below puts the DOM back in step with
  // `open`: a controlled parent that refuses the change (keeps open) reopens it.
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    latest.current = { controlled, onOpenChange: props.onOpenChange };
  });
  useEffect(
    () => {
      if (!host.current) return;
      const mounted = mount(host.current, (next, reason) => {
        if (!latest.current.controlled) setUncontrolled(next);
        else setChanges((count) => count + 1);
        latest.current.onOpenChange?.(next, reason);
      });
      controller.current = mounted;
      return () => {
        mounted.destroy();
        controller.current = null;
      };
    },
    // biome-ignore lint/correctness/useExhaustiveDependencies: each component lists the options that need a new mount.
    deps,
  );
  useIsomorphicLayoutEffect(() => {
    controller.current?.setOpen(open);
  }, [open, changes]);

  return { open, initialOpen, host };
}

/** The element inside a fragment that holds only it, as <Render> wraps keyed children. */
export function unwrap(node: ReactNode): ReactNode {
  if (!isValidElement(node) || node.type !== Fragment) return node;
  const inner = (node.props as { children?: ReactNode }).children;
  return isValidElement(inner) ? inner : node;
}
