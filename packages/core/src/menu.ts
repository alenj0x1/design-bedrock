import type { menu, menuItem, OptionsOf } from "@design-bedrock/specs";
import {
  type AnchoredController,
  mountAnchored,
  type OpenChangeHandler,
  renderTrigger,
  triggerOf,
} from "./anchored.ts";
import { renderIcon } from "./icon.ts";
import { createId } from "./ids.ts";
import { nextIndex } from "./navigation.ts";
import type { Placement } from "./placement.ts";
import { hostAttrs } from "./popover.ts";
import { createTypeahead } from "./typeahead.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type MenuOptions = OptionsOf<typeof menu>;
export type MenuItemOptions = OptionsOf<typeof menuItem>;

/** Attributes a menu passes through unchanged; a test keeps it equal to the spec's list. */
export const MENU_PASSTHROUGH = ["id"] as const;
export const MENU_ITEM_PASSTHROUGH = ["id"] as const;

export type MenuAttrs = Partial<Record<(typeof MENU_PASSTHROUGH)[number], string>>;
export type MenuItemAttrs = Partial<Record<(typeof MENU_ITEM_PASSTHROUGH)[number], string>>;

const ROLES = { item: "menuitem", checkbox: "menuitemcheckbox", radio: "menuitemradio" } as const;
const ITEM = ".bd-menu__item";

/** The <bd-menu> host: the menu button, then the list of items. */
export function renderMenu<C = never>(
  options: MenuOptions,
  children: Child<C>[],
  extra?: MenuAttrs,
): VNode<C> {
  const id = passthrough(MENU_PASSTHROUGH, extra).id ?? createId("menu");
  const triggerId = `${id}-trigger`;
  const trigger = renderTrigger(
    options,
    {
      id: triggerId,
      "aria-haspopup": "menu",
      "aria-expanded": String(options.open === true),
      "aria-controls": id,
      commandfor: id,
      command: "toggle-popover",
    },
    true,
  );
  const attrs: Attrs = {
    class: "bd-menu",
    id,
    role: "menu",
    "aria-labelledby": triggerId,
    tabindex: "-1",
    popover: "auto",
  };
  if (options.placement && options.placement !== "bottom-start") {
    attrs["data-bd-placement"] = options.placement;
  }
  const list = h<C>("div", attrs, children, "root");
  return h<C>("bd-menu", hostAttrs("bd-menu__host", options.size), [trigger, list], "host");
}

/** One item: a button, or a link when it navigates. Out of the tab order; arrows reach it. */
export function renderMenuItem<C = never>(
  options: MenuItemOptions,
  children: Child<C>[],
  extra?: MenuItemAttrs,
): VNode<C> {
  const link = options.as === "a";
  const kind = options.kind ?? "item";
  const attrs: Attrs = { class: "bd-menu__item" };
  if (link) {
    if (options.href && !options.disabled) attrs.href = options.href;
  } else {
    attrs.type = "button";
  }
  attrs.role = ROLES[kind];
  attrs.tabindex = "-1";
  if (kind !== "item") attrs["aria-checked"] = String(options.checked === true);
  if (options.disabled) attrs["aria-disabled"] = "true";
  if (options.tone === "danger") attrs["data-bd-tone"] = "danger";
  if (options.value) attrs["data-bd-value"] = options.value;
  const content: Child<C>[] = [];
  if (kind !== "item") {
    const check = renderIcon({ name: "check" });
    content.push({ ...check, attrs: { ...check.attrs, class: "bd-icon bd-menu__check" } });
  }
  if (options.icon) content.push(renderIcon({ name: options.icon }));
  content.push(h("span", { class: "bd-menu__label" }, children));
  return h(
    link ? "a" : "button",
    { ...attrs, ...passthrough(MENU_ITEM_PASSTHROUGH, extra) },
    content,
    "root",
  );
}

export function renderMenuSeparator(): VNode {
  return h("div", { class: "bd-menu__separator", role: "separator" }, [], "root");
}

export interface MenuSelectDetail {
  value: string | null;
  /** The new state of a checkbox or radio item; null for other items. */
  checked: boolean | null;
}

export interface MenuMountOptions {
  placement?: Placement;
  onOpenChange?: OpenChangeHandler;
  /**
   * Flips aria-checked of checkbox and radio items when they are activated. Adapters that
   * render the checked state themselves, such as React, turn it off.
   */
  manageChecked?: boolean;
}

/**
 * Wires a menu rendered by renderMenu, as in the WAI-ARIA APG menu button: arrows, Home, End and
 * typeahead move focus between items; Enter, Space or a click activates one, fires bd-select on
 * it and closes the menu with focus back on the trigger, unless the event or the click was
 * cancelled; Escape closes it; Tab closes it and moves on from the trigger.
 */
export function mountMenu(host: Element, options: MenuMountOptions = {}): AnchoredController {
  const panel = host.querySelector<HTMLElement>(".bd-menu");
  if (!panel) throw new Error("mountMenu needs the HTML of renderMenu");
  const trigger = triggerOf(host, panel);
  const doc = panel.ownerDocument;
  const typeahead = createTypeahead();
  const items = () => Array.from(panel.querySelectorAll<HTMLElement>(ITEM));
  let focusOnOpen: "first" | "last" | null = null;

  const focusEdge = (edge: "first" | "last") => {
    const list = items();
    (edge === "first" ? list[0] : list.at(-1))?.focus({ preventScroll: true });
  };
  const anchored = mountAnchored(panel, trigger, {
    placement:
      options.placement ??
      (panel.getAttribute("data-bd-placement") as Placement | null) ??
      "bottom-start",
    expands: true,
    onOpenChange: options.onOpenChange,
    onToggle(open) {
      if (open && focusOnOpen) focusEdge(focusOnOpen);
      focusOnOpen = null;
      if (!open) typeahead.reset();
    },
  });

  const onTriggerClick = () => {
    focusOnOpen = "first";
  };
  const onTriggerKeydown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const edge = event.key === "ArrowDown" ? "first" : "last";
    if (anchored.open) {
      focusEdge(edge);
      return;
    }
    focusOnOpen = edge;
    anchored.show("trigger");
  };
  const onKeydown = (event: KeyboardEvent) => {
    const list = items();
    const current = list.indexOf(doc.activeElement as HTMLElement);
    const next = nextIndex(current, event.key, { count: list.length, orientation: "vertical" });
    if (next !== null) {
      event.preventDefault();
      list[next]?.focus();
      return;
    }
    if (event.key === "Tab") {
      // Focus goes back to the trigger first, so Tab moves on from there.
      anchored.hide("blur", true);
      return;
    }
    const item = list[current];
    if (event.key === " " && item?.localName === "a") {
      event.preventDefault();
      item.click();
      return;
    }
    if (
      event.key.length === 1 &&
      event.key !== " " &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const found = typeahead.type(event.key, list.map(labelOf), current);
      if (found >= 0) {
        event.preventDefault();
        list[found]?.focus();
      }
    }
  };
  // Focus follows the pointer, so the keyboard continues from the item under it.
  const onPointerMove = (event: PointerEvent) => {
    const item = event.target instanceof Element ? event.target.closest(ITEM) : null;
    if (item instanceof HTMLElement && item !== doc.activeElement)
      item.focus({ preventScroll: true });
  };
  // On the document, so the item's own click listeners (and React's) run first and can cancel.
  const onClick = (event: MouseEvent) => {
    const item = event.target instanceof Element ? event.target.closest(ITEM) : null;
    if (!(item instanceof HTMLElement) || !panel.contains(item)) return;
    if (item.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      return;
    }
    if (event.defaultPrevented) return;
    const role = item.getAttribute("role");
    let checked: boolean | null = null;
    if (role === "menuitemcheckbox") checked = item.getAttribute("aria-checked") !== "true";
    if (role === "menuitemradio") checked = true;
    if (checked !== null && options.manageChecked !== false) setChecked(item, checked);
    const detail: MenuSelectDetail = { value: item.getAttribute("data-bd-value"), checked };
    const select = new CustomEvent("bd-select", { bubbles: true, cancelable: true, detail });
    if (item.dispatchEvent(select)) anchored.hide("select", true);
  };

  trigger.addEventListener("click", onTriggerClick);
  trigger.addEventListener("keydown", onTriggerKeydown);
  panel.addEventListener("keydown", onKeydown);
  panel.addEventListener("pointermove", onPointerMove);
  doc.addEventListener("click", onClick);

  return {
    ...anchored,
    get open() {
      return anchored.open;
    },
    destroy() {
      trigger.removeEventListener("click", onTriggerClick);
      trigger.removeEventListener("keydown", onTriggerKeydown);
      panel.removeEventListener("keydown", onKeydown);
      panel.removeEventListener("pointermove", onPointerMove);
      doc.removeEventListener("click", onClick);
      anchored.destroy();
    },
  };
}

function labelOf(item: HTMLElement): string {
  return item.querySelector(".bd-menu__label")?.textContent ?? item.textContent ?? "";
}

/** A checkbox item flips; a radio item turns on and the others of its group, between separators, off. */
function setChecked(item: HTMLElement, checked: boolean): void {
  if (item.getAttribute("role") === "menuitemradio") {
    for (const step of ["previousElementSibling", "nextElementSibling"] as const) {
      let sibling = item[step];
      while (sibling && sibling.getAttribute("role") !== "separator") {
        if (sibling.getAttribute("role") === "menuitemradio")
          sibling.setAttribute("aria-checked", "false");
        sibling = sibling[step];
      }
    }
  }
  item.setAttribute("aria-checked", String(checked));
}
