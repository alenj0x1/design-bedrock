import type { OptionsOf, tabPanel, tabs } from "@design-bedrock/specs";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type TabsOptions = OptionsOf<typeof tabs>;
export type TabPanelOptions = OptionsOf<typeof tabPanel>;

/** Attributes tabs pass through unchanged; a test keeps it equal to the spec's list. */
export const TABS_PASSTHROUGH = ["id"] as const;
export const TAB_PANEL_PASSTHROUGH = [] as const;

export type TabsAttrs = Partial<Record<(typeof TABS_PASSTHROUGH)[number], string>>;

/** One panel of a tabs component: its options and its content. */
export interface TabsPanel<C = never> extends TabPanelOptions {
  children: Child<C>[];
}

/** The value a panel stands for: its own, or its index. */
export function panelValue(panel: TabPanelOptions, index: number): string {
  return panel.value ?? String(index);
}

/** The panel that shows: the enabled one with `value`, else the first enabled, else -1. */
export function selectedIndex(panels: readonly TabPanelOptions[], value?: string | null): number {
  const chosen = panels.findIndex((panel, i) => !panel.disabled && panelValue(panel, i) === value);
  return chosen >= 0 ? chosen : panels.findIndex((panel) => !panel.disabled);
}

/**
 * The DOM of a tabs component: the tab list built from the panels' labels, then the panels.
 * `baseId` names the tabs and panels that point at each other: `<baseId>-tab-<i>` and
 * `<baseId>-panel-<i>`.
 */
export function renderTabs<C = never>(
  options: TabsOptions,
  panels: readonly TabsPanel<C>[],
  baseId: string,
  extra?: TabsAttrs,
): VNode<C> {
  const selected = selectedIndex(panels, options.value);
  const attrs: Attrs = { class: "bd-tabs" };
  if (options.orientation === "vertical") attrs["data-bd-orientation"] = "vertical";
  if (options.activation === "manual") attrs["data-bd-activation"] = "manual";
  if (options.size) attrs["data-bd-size"] = options.size;

  const list: Attrs = { class: "bd-tabs__list", role: "tablist" };
  if (options.label) list["aria-label"] = options.label;
  if (options.orientation === "vertical") list["aria-orientation"] = "vertical";

  const tabNodes = panels.map((panel, i) => {
    const tab: Attrs = {
      type: "button",
      class: "bd-tabs__tab",
      role: "tab",
      id: `${baseId}-tab-${i}`,
      "aria-selected": String(i === selected),
      "aria-controls": `${baseId}-panel-${i}`,
      tabindex: i === selected ? "0" : "-1",
    };
    if (panel.value) tab.value = panel.value;
    if (panel.disabled) tab.disabled = "";
    return h<C>("button", tab, [panel.label ?? ""], "tab");
  });

  const panelNodes = panels.map((panel, i) => {
    const attrs: Attrs = {
      class: "bd-tab-panel",
      role: "tabpanel",
      id: `${baseId}-panel-${i}`,
      "aria-labelledby": `${baseId}-tab-${i}`,
      tabindex: "0",
    };
    if (i !== selected) attrs.hidden = "";
    return h<C>("div", attrs, panel.children, "panel");
  });

  return h<C>(
    "bd-tabs",
    { ...attrs, ...passthrough(TABS_PASSTHROUGH, extra) },
    [h<C>("div", list, tabNodes, "list"), ...panelNodes],
    "root",
  );
}

/** A tab-panel on its own, outside tabs: a plain block with its content. */
export function renderTabPanel<C = never>(
  _options: TabPanelOptions,
  children: Child<C>[],
): VNode<C> {
  return h<C>("div", { class: "bd-tab-panel" }, children, "root");
}
