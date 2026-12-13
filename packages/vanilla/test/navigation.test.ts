// @vitest-environment jsdom
import { DocumentError, parseDocument, SPECS } from "@design-bedrock/specs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  defineElements,
  documentToHtml,
  mountDocument,
  renderTree,
  start,
  toHtml,
} from "../src/index.ts";

const tabsDoc = (props: Record<string, string | boolean> = {}) => ({
  version: 1,
  root: {
    component: "tabs",
    props: { label: "Sections", id: "s", ...props },
    children: [
      { component: "tab-panel", props: { label: "One", value: "one" }, children: ["1"] },
      { component: "tab-panel", props: { label: "Two", disabled: true }, children: ["2"] },
      { component: "tab-panel", props: { label: "Three" }, children: ["3"] },
    ],
  },
});

function mountTabs(props: Record<string, string | boolean> = {}, dir?: string) {
  document.body.innerHTML = "";
  const container = document.createElement("div");
  if (dir) container.setAttribute("dir", dir);
  document.body.append(container);
  mountDocument(container, tabsDoc(props));
  const tabs = [...container.querySelectorAll<HTMLButtonElement>("[role=tab]")];
  const panels = [...container.querySelectorAll<HTMLElement>("[role=tabpanel]")];
  return {
    root: container.querySelector("bd-tabs") as HTMLElement & { value: string | null },
    tabs,
    panels,
  };
}

const press = (element: Element, key: string) =>
  element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

const state = (tabs: HTMLButtonElement[], panels: HTMLElement[]) =>
  tabs.map((tab, i) => [tab.getAttribute("aria-selected"), tab.tabIndex, panels[i]?.hidden]);

describe("<bd-tabs>", () => {
  beforeEach(() => defineElements());

  it("is defined once, even when defined again", () => {
    expect(customElements.get("bd-tabs")).toBeDefined();
    expect(() => defineElements()).not.toThrow();
    start();
    expect(customElements.get("bd-tabs")).toBeDefined();
  });

  it("selects with the arrows, skipping disabled tabs, with a roving tabindex", () => {
    const { tabs, panels } = mountTabs();
    tabs[0]?.focus();
    press(tabs[0] as Element, "ArrowRight");
    expect(document.activeElement).toBe(tabs[2]);
    expect(state(tabs, panels)).toEqual([
      ["false", -1, true],
      ["false", -1, true],
      ["true", 0, false],
    ]);
    press(tabs[2] as Element, "ArrowRight");
    expect(document.activeElement).toBe(tabs[0]);
    press(tabs[0] as Element, "End");
    expect(document.activeElement).toBe(tabs[2]);
    press(tabs[2] as Element, "Home");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("reverses Left and Right in right-to-left text", () => {
    const { tabs } = mountTabs({}, "rtl");
    press(tabs[0] as Element, "ArrowLeft");
    expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
    press(tabs[2] as Element, "ArrowRight");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("uses Up and Down when vertical", () => {
    const { tabs } = mountTabs({ orientation: "vertical" });
    press(tabs[0] as Element, "ArrowRight");
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    press(tabs[0] as Element, "ArrowDown");
    expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
  });

  it("only moves focus with manual activation, and selects on click", () => {
    const { tabs, panels } = mountTabs({ activation: "manual" });
    press(tabs[0] as Element, "ArrowRight");
    expect(document.activeElement).toBe(tabs[2]);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    tabs[2]?.click();
    expect(state(tabs, panels)[2]).toEqual(["true", 0, false]);
  });

  it("fires a cancelable bd-change with the value", () => {
    const { root, tabs } = mountTabs({ value: "one" });
    const listener = vi.fn((event: Event) => event.preventDefault());
    root.addEventListener("bd-change", listener);
    tabs[2]?.click();
    expect((listener.mock.calls[0] as unknown as [CustomEvent])[0].detail).toEqual({
      value: "2",
      index: 2,
    });
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    root.removeEventListener("bd-change", listener);
    tabs[2]?.click();
    expect(root.value).toBe("2");
    root.value = "one";
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
  });

  it("leaves nested tabs to their own element", () => {
    document.body.innerHTML = "";
    const outer = {
      version: 1,
      root: {
        component: "tabs",
        props: { label: "Outer", id: "o" },
        children: [
          { component: "tab-panel", props: { label: "A" }, children: [tabsDoc().root] },
          { component: "tab-panel", props: { label: "B" }, children: ["B"] },
        ],
      },
    };
    const container = document.createElement("div");
    document.body.append(container);
    mountDocument(container, outer);
    const inner = container.querySelectorAll<HTMLButtonElement>("#s [role=tab]");
    press(inner[0] as Element, "ArrowRight");
    expect(inner[2]?.getAttribute("aria-selected")).toBe("true");
    expect(container.querySelector("#o-tab-0")?.getAttribute("aria-selected")).toBe("true");
  });
});

describe("<bd-tabs> overflow", () => {
  beforeEach(() => defineElements());

  function measure(list: HTMLElement, scrollWidth: number) {
    Object.defineProperty(list, "scrollWidth", { configurable: true, value: scrollWidth });
    Object.defineProperty(list, "clientWidth", { configurable: true, value: 200 });
  }

  it("marks the edges that hide tabs as the list scrolls", () => {
    const { root } = mountTabs();
    const list = root.querySelector(".bd-tabs__list") as HTMLElement;
    measure(list, 500);
    list.scrollLeft = 0;
    list.dispatchEvent(new Event("scroll"));
    expect(list.hasAttribute("data-bd-overflow-start")).toBe(false);
    expect(list.hasAttribute("data-bd-overflow-end")).toBe(true);
    list.scrollLeft = 150;
    list.dispatchEvent(new Event("scroll"));
    expect(list.hasAttribute("data-bd-overflow-start")).toBe(true);
    expect(list.hasAttribute("data-bd-overflow-end")).toBe(true);
    measure(list, 200);
    list.scrollLeft = 0;
    list.dispatchEvent(new Event("scroll"));
    expect(list.hasAttribute("data-bd-overflow-start")).toBe(false);
    expect(list.hasAttribute("data-bd-overflow-end")).toBe(false);
  });

  it("scrolls sideways with the wheel while there is more, then lets the page scroll", () => {
    const { root } = mountTabs();
    const list = root.querySelector(".bd-tabs__list") as HTMLElement;
    measure(list, 500);
    list.scrollLeft = 0;
    const wheel = (deltaY: number) =>
      list.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
    expect(wheel(100)).toBe(false);
    expect(list.scrollLeft).toBe(100);
    expect(wheel(-100)).toBe(false);
    expect(list.scrollLeft).toBe(0);
    expect(wheel(-100)).toBe(true);
  });

  it("scrolls only the list to show a focused tab", () => {
    const { root, tabs } = mountTabs();
    const list = root.querySelector(".bd-tabs__list") as HTMLElement;
    const scrollTo = vi.fn();
    list.scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    list.getBoundingClientRect = () => ({ left: 0, right: 200, top: 0, bottom: 40 }) as DOMRect;
    (tabs[2] as HTMLElement).getBoundingClientRect = () =>
      ({ left: 260, right: 340, top: 0, bottom: 40 }) as DOMRect;
    tabs[2]?.focus();
    expect(scrollTo).toHaveBeenCalledWith({ left: 140 });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe("links", () => {
  it("opens external links with noopener and a hidden note", () => {
    const html = toHtml(
      renderTree({
        component: "link",
        props: { href: "https://example.com", external: true },
        children: ["Docs"],
      }),
    );
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('<span class="bd-sr-only"> (opens in a new tab)</span>');
  });

  it("refuses unsafe hrefs and attributes a link must set itself", () => {
    expect(() =>
      documentToHtml({
        version: 1,
        root: { component: "link", props: { href: "javascript:alert(1)" } },
      }),
    ).toThrow(DocumentError);
    expect(() =>
      documentToHtml({
        version: 1,
        root: { component: "link", props: { href: "/", target: "_blank" } },
      }),
    ).toThrow(DocumentError);
  });
});

describe("layout documents", () => {
  const page = {
    version: 1,
    title: "Settings",
    root: {
      component: "stack",
      props: { as: "main", gap: "8" },
      children: [
        {
          component: "breadcrumbs",
          children: [{ component: "link", props: { href: "/" }, children: ["Home"] }, "Settings"],
        },
        { component: "heading", props: { level: 1 }, children: ["Settings"] },
        {
          component: "grid",
          props: { columns: 2 },
          children: [
            {
              component: "card",
              props: { title: "Profile" },
              children: [
                {
                  component: "stack",
                  props: { direction: "row", gap: "2", wrap: true },
                  children: [
                    { component: "text", props: { as: "span" }, children: ["Ana"] },
                    { component: "divider", props: { orientation: "vertical" } },
                    {
                      component: "text",
                      props: { as: "span", tone: "muted" },
                      children: ["Owner"],
                    },
                  ],
                },
              ],
            },
            {
              component: "stack",
              props: { as: "form", action: "/save", method: "post", "aria-label": "Save" },
              children: [{ component: "button", props: { type: "submit" }, children: ["Save"] }],
            },
          ],
        },
      ],
    },
  };

  it("validates and renders nested stacks, grids and cards", () => {
    expect(parseDocument(page, SPECS)).toEqual(page);
    const container = document.createElement("div");
    mountDocument(container, page);
    expect(
      container.querySelector("main.bd-stack[data-bd-gap='8'] > nav.bd-breadcrumbs"),
    ).not.toBeNull();
    expect(container.querySelector("[aria-current=page]")?.textContent).toBe("Settings");
    expect(
      container.querySelector(".bd-grid[data-bd-columns='2'] > .bd-card h3.bd-card__title")
        ?.textContent,
    ).toBe("Profile");
    expect(
      container.querySelector(
        ".bd-card .bd-stack[data-bd-direction=row] > hr[aria-orientation=vertical]",
      ),
    ).not.toBeNull();
    const form = container.querySelector("form") as HTMLFormElement;
    expect(form.getAttribute("action")).toBe("/save");
    expect(form.getAttribute("method")).toBe("post");
  });

  const refused: [string, unknown, string][] = [
    [
      "a javascript: form action",
      { component: "stack", props: { as: "form", action: "javascript:x" } },
      "root.props.action",
    ],
    ["action outside a form", { component: "stack", props: { action: "/x" } }, "root.props.action"],
    ["text directly in a stack", { component: "stack", children: ["loose"] }, "root.children[0]"],
    [
      "a button in a heading",
      { component: "heading", children: [{ component: "button" }] },
      "root.children[0]",
    ],
    [
      "a fractional column count",
      { component: "grid", props: { columns: 2.5 } },
      "root.props.columns",
    ],
    ["13 columns", { component: "grid", props: { columns: 13 } }, "root.props.columns"],
    ["a heading level 7", { component: "heading", props: { level: 7 } }, "root.props.level"],
    ["a gap outside the scale", { component: "stack", props: { gap: "7" } }, "root.props.gap"],
    ["tabs without a label", { component: "tabs" }, "root.props.label"],
    [
      "text in tabs",
      { component: "tabs", props: { label: "x" }, children: ["x"] },
      "root.children[0]",
    ],
    ["a panel without a label", { component: "tab-panel" }, "root.props.label"],
  ];

  it.each(refused)("refuses %s", (_, root, path) => {
    try {
      parseDocument({ version: 1, root }, SPECS);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(DocumentError);
      expect((error as DocumentError).path).toBe(path);
    }
  });
});
