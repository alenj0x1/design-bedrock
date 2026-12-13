// @vitest-environment jsdom
import { act, createElement, Fragment, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Breadcrumbs, Card, Link, Stack, TabPanel, Tabs, type TabsProps } from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mount(element: ReactNode, dir?: string) {
  const container = document.createElement("div");
  if (dir) container.setAttribute("dir", dir);
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root };
}

const panels = [
  createElement(TabPanel, { key: "a", label: "One", value: "one" }, "1"),
  createElement(TabPanel, { key: "b", label: "Two", disabled: true }, "2"),
  createElement(TabPanel, { key: "c", label: "Three", value: "three" }, "3"),
];
const tabsOf = (container: Element) => [
  ...container.querySelectorAll<HTMLButtonElement>("[role=tab]"),
];
const press = (element: Element, key: string) =>
  act(() => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
const selected = (container: Element) =>
  tabsOf(container).map((tab) => tab.getAttribute("aria-selected") === "true");

describe("Tabs", () => {
  it("switches by itself when uncontrolled, with a roving tabindex and focus", () => {
    const onValueChange = vi.fn();
    const { container } = mount(
      createElement(Tabs, { label: "Sections", onValueChange } as TabsProps, panels),
    );
    const tabs = tabsOf(container);
    act(() => tabs[0]?.focus());
    press(tabs[0] as Element, "ArrowRight");
    expect(document.activeElement).toBe(tabs[2]);
    expect(selected(container)).toEqual([false, false, true]);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([-1, -1, 0]);
    expect(onValueChange).toHaveBeenLastCalledWith("three");
    const hidden = [...container.querySelectorAll<HTMLElement>("[role=tabpanel]")].map(
      (panel) => panel.hidden,
    );
    expect(hidden).toEqual([true, true, false]);
  });

  it("follows value when controlled and asks for changes", () => {
    const onValueChange = vi.fn();
    const props = { label: "Sections", value: "three", onValueChange } as TabsProps;
    const { container, root } = mount(createElement(Tabs, props, panels));
    expect(selected(container)).toEqual([false, false, true]);
    act(() => tabsOf(container)[0]?.click());
    expect(onValueChange).toHaveBeenCalledWith("one");
    expect(selected(container)).toEqual([false, false, true]);
    act(() => root.render(createElement(Tabs, { ...props, value: "one" }, panels)));
    expect(selected(container)).toEqual([true, false, false]);
  });

  it("starts at defaultValue and reverses the arrows in right-to-left text", () => {
    const { container } = mount(
      createElement(Tabs, { label: "Sections", defaultValue: "three" } as TabsProps, panels),
      "rtl",
    );
    press(tabsOf(container)[2] as Element, "ArrowLeft");
    expect(selected(container)).toEqual([true, false, false]);
  });

  it("only moves focus with manual activation", () => {
    const { container } = mount(
      createElement(Tabs, { label: "Sections", activation: "manual" } as TabsProps, panels),
    );
    const tabs = tabsOf(container);
    press(tabs[0] as Element, "End");
    expect(document.activeElement).toBe(tabs[2]);
    expect(selected(container)).toEqual([true, false, false]);
    act(() => tabs[2]?.click());
    expect(selected(container)).toEqual([false, false, true]);
  });

  it("marks the edges of a list that hides tabs, and scrolls it with the wheel", () => {
    const { container } = mount(createElement(Tabs, { label: "Sections" } as TabsProps, panels));
    const list = container.querySelector(".bd-tabs__list") as HTMLElement;
    Object.defineProperty(list, "scrollWidth", { configurable: true, value: 500 });
    Object.defineProperty(list, "clientWidth", { configurable: true, value: 200 });
    act(() => {
      list.dispatchEvent(new Event("scroll"));
    });
    expect(list.hasAttribute("data-bd-overflow-end")).toBe(true);
    act(() => {
      list.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, cancelable: true }));
      // Browsers fire scroll after the position changes; jsdom does not.
      list.dispatchEvent(new Event("scroll"));
    });
    expect(list.scrollLeft).toBe(120);
    expect(list.hasAttribute("data-bd-overflow-start")).toBe(true);
  });

  it("finds panels inside fragments and links them with an id of its own", () => {
    const html = renderToStaticMarkup(
      createElement(Tabs, { label: "x" } as TabsProps, createElement(Fragment, null, panels)),
    );
    expect(html.match(/role="tab"/g)).toHaveLength(3);
    const id = /id="([^"]+)-tab-0"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`aria-labelledby="${id}-tab-0"`);
  });
});

describe("Breadcrumbs", () => {
  it("marks the last Link, or the last text, as the current page", () => {
    const withLink = renderToStaticMarkup(
      createElement(
        Breadcrumbs,
        null,
        createElement(Link, { href: "/" }, "Home"),
        createElement(Link, { href: "/docs" }, "Docs"),
      ),
    );
    expect(withLink).toContain('<a class="bd-link" href="/docs" aria-current="page">Docs</a>');
    expect(withLink).not.toContain('href="/" aria-current');
    const withText = renderToStaticMarkup(
      createElement(
        Breadcrumbs,
        { label: "Ruta" },
        createElement(Link, { href: "/" }, "Home"),
        "Docs",
      ),
    );
    expect(withText).toContain('aria-label="Ruta"');
    expect(withText).toContain(
      '<span class="bd-breadcrumbs__current" aria-current="page">Docs</span>',
    );
  });
});

describe("thin components", () => {
  it("opens external links safely", () => {
    const html = renderToStaticMarkup(
      createElement(Link, { href: "https://example.com", external: true }, "Docs"),
    );
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("(opens in a new tab)");
  });

  it("puts a card footer after the body", () => {
    const html = renderToStaticMarkup(
      createElement(Card, { title: "Plan", footer: createElement("span", null, "Act") }, "Body"),
    );
    expect(html).toBe(
      '<div class="bd-card"><div class="bd-card__header"><h3 class="bd-card__title">Plan</h3></div><div class="bd-card__body">Body</div><div class="bd-card__footer"><span>Act</span></div></div>',
    );
  });

  it("submits a form stack through onSubmit", () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const { container } = mount(
      createElement(
        Stack,
        { as: "form", action: "/s", onSubmit },
        createElement("button", { type: "submit" }, "Go"),
      ),
    );
    act(() => (container.querySelector("button") as HTMLButtonElement).click());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
