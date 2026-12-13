// @vitest-environment jsdom
// jsdom has no Popover API, invoker commands, anchor positioning or showModal: the components run
// on the core's fallbacks here, with dialog methods stubbed and a style that shows open panels
// (jsdom hides every [popover] and refuses focus inside it).
import { installInvokerShim } from "@design-bedrock/core";
import { act, createElement, type ReactNode, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  Button,
  Dialog,
  DialogFooter,
  Menu,
  MenuItem,
  MenuSeparator,
  Popover,
  Tooltip,
} from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  vi.spyOn(CSS, "supports").mockReturnValue(false);
  const style = document.createElement("style");
  style.textContent = "[data-bd-popover-open] { display: block; }";
  document.head.append(style);
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  proto.show = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  installInvokerShim(document);
});

afterEach(() => {
  document.body.replaceChildren();
});

function mount(element: ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root };
}

const press = (key: string) =>
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
/** The MutationObserver that watches a dialog reports in a microtask. */
const settle = () => act(async () => {});
const isOpen = (element: Element | null) => element?.hasAttribute("data-bd-popover-open") ?? false;

/** A controlled dialog whose parent accepts every change. */
function Accepting() {
  const [open, setOpen] = useState(true);
  return createElement(Dialog, { id: "d4", title: "T", open, onOpenChange: setOpen });
}

describe("Dialog", () => {
  it("opens uncontrolled from a command button and reports Escape", async () => {
    const onOpenChange = vi.fn();
    const { container } = mount(
      createElement(
        "div",
        null,
        createElement(Button, { commandfor: "d1", command: "show-modal" }, "Open"),
        createElement(Dialog, { id: "d1", title: "Rename", onOpenChange }, "Body"),
      ),
    );
    const dialog = container.querySelector("dialog") as HTMLDialogElement;
    act(() => (container.querySelector(".bd-button") as HTMLButtonElement).click());
    await settle();
    expect(dialog.open).toBe(true);
    press("Escape");
    await settle();
    expect(dialog.open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([
      [true, "trigger"],
      [false, "escape"],
    ]);
  });

  it("follows a controlled open prop without reporting it back", async () => {
    const onOpenChange = vi.fn();
    const render = (open: boolean) =>
      createElement(Dialog, { id: "d2", title: "T", open, onOpenChange });
    const { container, root } = mount(render(false));
    const dialog = container.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(false);
    act(() => root.render(render(true)));
    await settle();
    expect(dialog.open).toBe(true);
    act(() => root.render(render(false)));
    await settle();
    expect(dialog.open).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("stays open and in step when a controlled parent refuses Escape and backdrop closes", async () => {
    const onOpenChange = vi.fn();
    const { container } = mount(
      createElement(Dialog, {
        id: "d3",
        title: "Unsaved changes",
        closeOnOutsideClick: true,
        open: true,
        onOpenChange,
      }),
    );
    await settle();
    const dialog = container.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    dialog.focus();
    press("Escape");
    await settle();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, "escape");
    expect(dialog.open).toBe(true);
    dialog.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 200, y: 100, width: 300, height: 200 });
    act(() => {
      dialog.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10 }),
      );
      dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 }));
    });
    await settle();
    expect(onOpenChange).toHaveBeenLastCalledWith(false, "outside");
    expect(dialog.open).toBe(true);
    // Still in step: Escape is still handled as the open top layer.
    press("Escape");
    await settle();
    expect(onOpenChange).toHaveBeenCalledTimes(3);
    expect(dialog.open).toBe(true);
  });

  it("closes when a controlled parent accepts the change", async () => {
    const { container } = mount(createElement(Accepting));
    await settle();
    const dialog = container.querySelector("dialog") as HTMLDialogElement;
    dialog.focus();
    press("Escape");
    await settle();
    expect(dialog.open).toBe(false);
  });

  it("opens on the first render with defaultOpen and puts DialogFooter after the body", async () => {
    const { container } = mount(
      createElement(
        Dialog,
        { title: "T", defaultOpen: true },
        createElement("p", null, "Body"),
        createElement(DialogFooter, null, createElement(Button, null, "OK")),
      ),
    );
    await settle();
    const dialog = container.querySelector("dialog") as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    expect([...dialog.children].map((child) => child.className)).toEqual([
      "bd-dialog__header",
      "bd-dialog__body",
      "bd-dialog__footer",
    ]);
    expect(dialog.getAttribute("aria-labelledby")).toBe(dialog.querySelector("h2")?.id);
  });
});

function Example(props: { onSelect: () => void; onOpenChange: () => void }) {
  const [grid, setGrid] = useState(false);
  return createElement(
    Menu,
    { label: "View", onOpenChange: props.onOpenChange },
    createElement(MenuItem, { onSelect: props.onSelect }, "Zoom in"),
    createElement(MenuSeparator),
    createElement(
      MenuItem,
      { kind: "checkbox", checked: grid, onCheckedChange: setGrid },
      "Show grid",
    ),
  );
}

describe("Menu", () => {
  it("opens from its button, focuses the first item and reports the selection", () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    const { container } = mount(createElement(Example, { onSelect, onOpenChange }));
    const trigger = container.querySelector(".bd-button") as HTMLButtonElement;
    const list = container.querySelector(".bd-menu") as HTMLElement;
    act(() => trigger.click());
    expect(isOpen(list)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const items = list.querySelectorAll<HTMLElement>(".bd-menu__item");
    expect(document.activeElement).toBe(items[0]);
    act(() => items[0]?.click());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(isOpen(list)).toBe(false);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
    expect(onOpenChange.mock.calls).toEqual([
      [true, "trigger"],
      [false, "select"],
    ]);
  });

  it("renders the checked state of checkbox items from props", () => {
    const { container } = mount(
      createElement(Example, { onSelect: vi.fn(), onOpenChange: vi.fn() }),
    );
    act(() => (container.querySelector(".bd-button") as HTMLButtonElement).click());
    const item = container.querySelectorAll<HTMLElement>(".bd-menu__item")[1] as HTMLElement;
    expect(item.getAttribute("aria-checked")).toBe("false");
    act(() => item.click());
    expect(item.getAttribute("aria-checked")).toBe("true");
  });

  it("moves with the arrow keys and closes on Escape", () => {
    const { container } = mount(
      createElement(Example, { onSelect: vi.fn(), onOpenChange: vi.fn() }),
    );
    const trigger = container.querySelector(".bd-button") as HTMLButtonElement;
    act(() => trigger.focus());
    press("ArrowDown");
    const items = container.querySelectorAll<HTMLElement>(".bd-menu__item");
    expect(document.activeElement).toBe(items[0]);
    press("ArrowDown");
    expect(document.activeElement).toBe(items[1]);
    press("Escape");
    expect(document.activeElement).toBe(trigger);
  });
});

describe("Popover", () => {
  it("can be controlled", () => {
    const onOpenChange = vi.fn();
    const render = (open: boolean) =>
      createElement(Popover, { label: "Details", open, onOpenChange }, "Text");
    const { container, root } = mount(render(true));
    const panel = container.querySelector(".bd-popover") as HTMLElement;
    expect(isOpen(panel)).toBe(true);
    act(() => root.render(render(false)));
    expect(isOpen(panel)).toBe(false);
    act(() => (container.querySelector(".bd-button") as HTMLButtonElement).click());
    expect(onOpenChange).toHaveBeenCalledWith(true, "trigger");
  });
});

describe("Tooltip", () => {
  it("adds its id to the trigger's aria-describedby", () => {
    const { container } = mount(
      createElement(
        Tooltip,
        { content: "Copy link", id: "tip" },
        createElement(Button, { "aria-label": "Copy", "aria-describedby": "note" }, "C"),
      ),
    );
    expect(container.querySelector(".bd-button")?.getAttribute("aria-describedby")).toBe(
      "note tip",
    );
  });

  it("opens on keyboard focus and reports it", () => {
    const onOpenChange = vi.fn();
    const { container } = mount(
      createElement(Tooltip, { content: "Hint", onOpenChange }, createElement(Button, null, "B")),
    );
    act(() => (container.querySelector(".bd-button") as HTMLButtonElement).focus());
    expect(isOpen(container.querySelector(".bd-tooltip"))).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true, "focus");
  });
});
