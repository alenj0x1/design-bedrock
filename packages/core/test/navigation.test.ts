import { breadcrumbs, link, tabPanel, tabs } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  BREADCRUMBS_PASSTHROUGH,
  h,
  isVNode,
  LINK_PASSTHROUGH,
  nextIndex,
  renderBreadcrumbs,
  renderLink,
  renderTabs,
  selectedIndex,
  TAB_PANEL_PASSTHROUGH,
  TABS_PASSTHROUGH,
  type VNode,
} from "../src/index.ts";

describe("nextIndex", () => {
  const count = 4;

  it("moves with the arrows of the orientation and wraps around", () => {
    expect(nextIndex(0, "ArrowRight", { count })).toBe(1);
    expect(nextIndex(3, "ArrowRight", { count })).toBe(0);
    expect(nextIndex(0, "ArrowLeft", { count })).toBe(3);
    expect(nextIndex(0, "ArrowDown", { count })).toBeNull();
    expect(nextIndex(1, "ArrowDown", { count, orientation: "vertical" })).toBe(2);
    expect(nextIndex(0, "ArrowUp", { count, orientation: "vertical" })).toBe(3);
    expect(nextIndex(1, "ArrowRight", { count, orientation: "vertical" })).toBeNull();
  });

  it("reverses Left and Right in right-to-left text", () => {
    expect(nextIndex(0, "ArrowLeft", { count, dir: "rtl" })).toBe(1);
    expect(nextIndex(0, "ArrowRight", { count, dir: "rtl" })).toBe(3);
    expect(nextIndex(0, "ArrowDown", { count, dir: "rtl", orientation: "vertical" })).toBe(1);
  });

  it("goes to the first and last enabled items with Home and End", () => {
    const disabled = (i: number) => i === 0 || i === 3;
    expect(nextIndex(2, "Home", { count, disabled })).toBe(1);
    expect(nextIndex(1, "End", { count, disabled })).toBe(2);
  });

  it("skips disabled items, and stays at the edge without loop", () => {
    const disabled = (i: number) => i === 1;
    expect(nextIndex(0, "ArrowRight", { count, disabled })).toBe(2);
    expect(nextIndex(2, "ArrowLeft", { count, disabled })).toBe(0);
    expect(nextIndex(3, "ArrowRight", { count, loop: false })).toBe(3);
  });

  it("returns null for other keys, empty lists and lists with nothing enabled", () => {
    expect(nextIndex(0, "a", { count })).toBeNull();
    expect(nextIndex(0, "ArrowRight", { count: 0 })).toBeNull();
    expect(nextIndex(0, "Home", { count, disabled: () => true })).toBeNull();
  });
});

describe("renderTabs", () => {
  it("keeps its passthrough lists equal to the specs", () => {
    expect([...TABS_PASSTHROUGH]).toEqual([...tabs.passthrough]);
    expect([...TAB_PANEL_PASSTHROUGH]).toEqual([...tabPanel.passthrough]);
  });

  const panels = [
    { label: "One", children: ["1"] },
    { label: "Two", value: "two", children: ["2"] },
    { label: "Three", disabled: true, children: ["3"] },
  ];

  it("selects by value, else the first enabled panel", () => {
    expect(selectedIndex(panels, "two")).toBe(1);
    expect(selectedIndex(panels, "2")).toBe(0);
    expect(selectedIndex(panels, null)).toBe(0);
    expect(selectedIndex([{ disabled: true }, {}])).toBe(1);
  });

  it("links tabs and panels and keeps one tab in the tab order", () => {
    const root = renderTabs({ label: "Sections", value: "two" }, panels, "t");
    expect(root.tag).toBe("bd-tabs");
    const [list, ...panelNodes] = root.children as VNode[];
    expect(list?.attrs).toEqual({
      class: "bd-tabs__list",
      role: "tablist",
      "aria-label": "Sections",
    });
    const tabNodes = list?.children as VNode[];
    expect(tabNodes.map((tab) => tab.attrs.tabindex)).toEqual(["-1", "0", "-1"]);
    expect(tabNodes[1]?.attrs).toMatchObject({
      id: "t-tab-1",
      "aria-controls": "t-panel-1",
      "aria-selected": "true",
      value: "two",
    });
    expect(tabNodes[2]?.attrs.disabled).toBe("");
    expect(panelNodes.map((panel) => panel.attrs.hidden)).toEqual(["", undefined, ""]);
    expect(panelNodes[1]?.attrs).toMatchObject({ role: "tabpanel", "aria-labelledby": "t-tab-1" });
  });

  it("reflects orientation and manual activation", () => {
    const root = renderTabs({ orientation: "vertical", activation: "manual" }, panels, "t");
    expect(root.attrs).toEqual({
      class: "bd-tabs",
      "data-bd-orientation": "vertical",
      "data-bd-activation": "manual",
    });
    expect((root.children[0] as VNode).attrs["aria-orientation"]).toBe("vertical");
  });
});

describe("renderLink", () => {
  it("keeps its passthrough list equal to the spec", () => {
    expect([...LINK_PASSTHROUGH]).toEqual([...link.passthrough]);
  });

  it("opens external links safely and says so", () => {
    const node = renderLink({ href: "https://example.com", external: true }, ["Docs"]);
    expect(node.attrs).toEqual({
      class: "bd-link",
      href: "https://example.com",
      target: "_blank",
      rel: "noopener noreferrer",
    });
    const external = node.children[1] as VNode;
    expect((external.children[0] as VNode).attrs.class).toBe("bd-icon");
    expect((external.children[1] as VNode).children).toEqual([" (opens in a new tab)"]);
    const translated = renderLink({ href: "/", external: true, externalLabel: "(nueva)" }, ["x"]);
    expect(JSON.stringify(translated)).toContain(" (nueva)");
  });

  it("never lets target or rel through", () => {
    const attrs = renderLink({ href: "/" }, [], { target: "_blank", rel: "opener" } as never).attrs;
    expect(attrs.target).toBeUndefined();
    expect(attrs.rel).toBeUndefined();
  });
});

describe("renderBreadcrumbs", () => {
  it("keeps its passthrough list equal to the spec", () => {
    expect([...BREADCRUMBS_PASSTHROUGH]).toEqual([...breadcrumbs.passthrough]);
  });

  it("marks the last item as the current page", () => {
    const home = renderLink({ href: "/" }, ["Home"]);
    const docs = renderLink({ href: "/docs" }, ["Docs"]);
    const withText = renderBreadcrumbs({}, [home, "Tokens"]);
    expect(withText.attrs["aria-label"]).toBe("Breadcrumb");
    const items = (withText.children[0] as VNode).children as VNode[];
    expect(((items[0] as VNode).children[0] as VNode).attrs["aria-current"]).toBeUndefined();
    expect(items[1]?.children[0]).toEqual(
      h("span", { class: "bd-breadcrumbs__current", "aria-current": "page" }, ["Tokens"]),
    );
    const withLink = renderBreadcrumbs({ label: "Ruta" }, [home, docs]);
    const last = ((withLink.children[0] as VNode).children[1] as VNode).children[0];
    expect(isVNode(last) && last.attrs["aria-current"]).toBe("page");
    expect(withLink.attrs["aria-label"]).toBe("Ruta");
  });
});
