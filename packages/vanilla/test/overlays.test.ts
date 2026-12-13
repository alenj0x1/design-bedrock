// @vitest-environment jsdom
// jsdom has no Popover API, invoker commands, anchor positioning or showModal: these tests run
// the custom elements on the fallbacks (popover, invoker shim, script positioner, backdrop
// clicks). Dialog methods are stubbed with the minimum the code calls; the top layer, focus
// trapping, :modal and the native closedby are left to the browser and not proven here. jsdom
// hides every [popover] and refuses focus inside hidden elements, so a style shows the open
// ones, as the fallback rules of the stylesheets do.
import { getSpec } from "@design-bedrock/specs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { mountDocument, start } from "../src/index.ts";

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
    if (this.open) throw new DOMException("Already open", "InvalidStateError");
    this.setAttribute("open", "");
    this.querySelector<HTMLElement>("button, [tabindex]")?.focus();
  };
  proto.close = function (this: HTMLDialogElement) {
    if (!this.open) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  start();
});

afterEach(() => {
  document.body.replaceChildren();
});

/** Mounts a spec example, or any tree, with a button before it to hold focus. */
function mount(tree: unknown) {
  const container = document.createElement("div");
  document.body.append(container);
  mountDocument(container, { version: 1, root: tree });
  const changes: { open: boolean; reason: string }[] = [];
  container.addEventListener("bd-open-change", (event) => {
    changes.push((event as CustomEvent).detail);
  });
  return { container, changes };
}

function example(component: string, id: string) {
  const tree = getSpec(component)?.examples.find((entry) => entry.id === id)?.tree;
  if (!tree) throw new Error(`No example ${component}/${id}`);
  return tree;
}

const press = (key: string, target: Element | null = document.activeElement) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  (target ?? document.body).dispatchEvent(event);
  return event;
};
const pointer = (type: string, target: Element, init: PointerEventInit = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: type !== "pointerenter" && type !== "pointerleave",
      pointerType: "mouse",
      ...init,
    }),
  );
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const isOpen = (element: Element | null) => element?.hasAttribute("data-bd-popover-open") ?? false;

describe("<bd-menu>", () => {
  const setup = (id = "actions") => {
    const { container, changes } = mount(example("menu", id));
    const trigger = container.querySelector<HTMLButtonElement>(".bd-button") as HTMLButtonElement;
    const list = container.querySelector<HTMLElement>(".bd-menu") as HTMLElement;
    const items = [...list.querySelectorAll<HTMLElement>(".bd-menu__item")];
    return { container, changes, trigger, list, items };
  };

  it("opens its example marked open when it connects, without an open-change", () => {
    const { list, trigger, changes } = setup("actions");
    expect(isOpen(list)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(changes).toEqual([]);
  });

  it("opens from the trigger and focuses the first item", () => {
    const { list, trigger, items, changes } = setup("more");
    trigger.focus();
    trigger.click();
    expect(isOpen(list)).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(items[0]);
    expect(changes).toEqual([{ open: true, reason: "trigger" }]);
  });

  it("opens with ArrowUp on the trigger on the last item", () => {
    const { trigger, items } = setup("more");
    trigger.focus();
    press("ArrowUp");
    expect(document.activeElement).toBe(items.at(-1));
  });

  it("moves with the arrows, Home, End and typeahead, and keeps disabled items reachable", () => {
    const { trigger, items } = setup("actions");
    trigger.focus();
    trigger.click();
    trigger.click();
    expect(document.activeElement).toBe(items[0]);
    press("ArrowDown");
    press("ArrowDown");
    expect(document.activeElement).toBe(items[2]);
    expect(items[2]?.getAttribute("aria-disabled")).toBe("true");
    press("End");
    expect(document.activeElement).toBe(items[3]);
    press("ArrowDown");
    expect(document.activeElement).toBe(items[0]);
    press("ArrowUp");
    expect(document.activeElement).toBe(items[3]);
    press("Home");
    press("d");
    expect(document.activeElement).toBe(items[1]);
    press("d");
    expect(document.activeElement).toBe(items[3]);
  });

  it("closes on Escape and returns focus to the trigger", () => {
    const { list, trigger, changes } = setup("more");
    trigger.focus();
    trigger.click();
    const event = press("Escape");
    expect(event.defaultPrevented).toBe(true);
    expect(isOpen(list)).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(changes.at(-1)).toEqual({ open: false, reason: "escape" });
  });

  it("fires bd-select on the activated item, then closes with focus on the trigger", () => {
    const { list, trigger, items, changes } = setup("small");
    trigger.focus();
    trigger.click();
    const selected = vi.fn((event: Event) => (event as CustomEvent).detail);
    list.addEventListener("bd-select", selected);
    items[1]?.click();
    expect(selected).toHaveReturnedWith({ value: "date", checked: null });
    expect(isOpen(list)).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(changes.at(-1)).toEqual({ open: false, reason: "select" });
  });

  it("ignores disabled items and stays open when bd-select is cancelled", () => {
    const { list, trigger, items } = setup("actions");
    trigger.click();
    trigger.click();
    const selected = vi.fn();
    list.addEventListener("bd-select", selected);
    items[2]?.click();
    expect(selected).not.toHaveBeenCalled();
    list.addEventListener("bd-select", (event) => event.preventDefault(), { once: true });
    items[0]?.click();
    expect(selected).toHaveBeenCalledTimes(1);
    expect(isOpen(list)).toBe(true);
  });

  it("flips checkbox items and keeps one radio item on per group", () => {
    const { trigger, items } = setup("checkable");
    const checked = () => items.map((item) => item.getAttribute("aria-checked"));
    expect(checked()).toEqual(["true", "false", "true", "false"]);
    trigger.click();
    items[0]?.click();
    trigger.click();
    items[3]?.click();
    expect(checked()).toEqual(["false", "false", "false", "true"]);
  });

  it("closes on a press outside, and not on one inside", () => {
    const { list, trigger, items, changes } = setup("more");
    trigger.click();
    pointer("pointerdown", items[0] as HTMLElement);
    expect(isOpen(list)).toBe(true);
    pointer("pointerdown", document.body);
    expect(isOpen(list)).toBe(false);
    expect(changes.at(-1)).toEqual({ open: false, reason: "outside" });
  });

  it("closes on Tab with focus back on the trigger, so Tab moves on from there", () => {
    const { list, trigger } = setup("more");
    trigger.focus();
    trigger.click();
    const event = press("Tab");
    expect(event.defaultPrevented).toBe(false);
    expect(isOpen(list)).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("moves focus to the item under the pointer", () => {
    const { trigger, items } = setup("more");
    trigger.click();
    pointer("pointermove", items[2] as HTMLElement);
    expect(document.activeElement).toBe(items[2]);
  });

  it("is placed next to its trigger by the script positioner", () => {
    const { list, trigger } = setup("more");
    trigger.click();
    expect(list.style.position).toBe("fixed");
    expect(list.style.top).not.toBe("");
  });
});

describe("<bd-popover>", () => {
  it("opens and closes from its trigger, and its open property changes it silently", () => {
    const { container, changes } = mount(example("popover", "with-actions"));
    const host = container.querySelector("bd-popover") as HTMLElement & { open: boolean };
    const trigger = container.querySelector(".bd-button") as HTMLButtonElement;
    const panel = container.querySelector(".bd-popover") as HTMLElement;
    trigger.click();
    expect(isOpen(panel)).toBe(true);
    trigger.click();
    expect(isOpen(panel)).toBe(false);
    host.open = true;
    expect(isOpen(panel)).toBe(true);
    expect(host.open).toBe(true);
    expect(changes).toEqual([
      { open: true, reason: "trigger" },
      { open: false, reason: "trigger" },
    ]);
  });

  it("closes only the top layer on Escape", () => {
    const { container } = mount({
      component: "popover",
      props: { id: "outer", label: "Outer" },
      children: [
        { component: "popover", props: { id: "inner", label: "Inner" }, children: ["Hi"] },
      ],
    });
    const [outerTrigger, innerTrigger] =
      container.querySelectorAll<HTMLButtonElement>(".bd-button");
    outerTrigger?.click();
    innerTrigger?.click();
    const outer = document.getElementById("outer");
    const inner = document.getElementById("inner");
    expect(isOpen(outer) && isOpen(inner)).toBe(true);
    press("Escape");
    expect(isOpen(inner)).toBe(false);
    expect(isOpen(outer)).toBe(true);
    expect(document.activeElement).toBe(innerTrigger);
  });
});

describe("<bd-dialog>", () => {
  const setup = (tree: unknown) => {
    const opener = document.createElement("button");
    opener.textContent = "Open";
    document.body.append(opener);
    const result = mount(tree);
    const dialog = result.container.querySelector("dialog") as HTMLDialogElement;
    opener.setAttribute("commandfor", dialog.id);
    opener.setAttribute("command", "show-modal");
    return { ...result, opener, dialog };
  };

  it("reopens a dialog marked open as a modal", () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const { dialog, changes } = setup(example("dialog", "form"));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    expect(changes).toEqual([]);
    spy.mockRestore();
  });

  it("opens from a command button and returns focus to it on Escape", async () => {
    const { dialog, opener, changes } = setup(example("dialog", "light-dismiss"));
    opener.focus();
    opener.click();
    await flush();
    expect(dialog.open).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);
    press("Escape");
    await flush();
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(changes).toEqual([
      { open: true, reason: "trigger" },
      { open: false, reason: "escape" },
    ]);
  });

  it("closes from its close button", async () => {
    const { dialog, opener, changes } = setup(example("dialog", "light-dismiss"));
    opener.click();
    await flush();
    dialog.querySelector<HTMLButtonElement>(".bd-dialog__close")?.click();
    await flush();
    expect(dialog.open).toBe(false);
    expect(changes.at(-1)).toEqual({ open: false, reason: "close-button" });
  });

  it("keeps a dialog open on Escape when closeOnEscape is off, and blocks the browser's close", async () => {
    const { dialog, opener } = setup({
      component: "dialog",
      props: { id: "busy", title: "Uploading", closeOnEscape: false },
    });
    expect(dialog.getAttribute("closedby")).toBe("none");
    opener.click();
    await flush();
    expect(press("Escape").defaultPrevented).toBe(true);
    await flush();
    expect(dialog.open).toBe(true);
  });

  it("closes on a click on the backdrop when closeOnOutsideClick is on", async () => {
    const { dialog, opener, changes } = setup(example("dialog", "light-dismiss"));
    dialog.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 200, y: 100, width: 300, height: 200 });
    opener.click();
    await flush();
    pointer("pointerdown", dialog, { clientX: 150, clientY: 150 });
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 150, clientY: 150 }));
    await flush();
    expect(dialog.open).toBe(false);
    expect(changes.at(-1)).toEqual({ open: false, reason: "outside" });
  });

  it("stays open on a backdrop click when closeOnOutsideClick is off", async () => {
    const { dialog } = setup(example("dialog", "form"));
    dialog.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 200, y: 100, width: 300, height: 200 });
    pointer("pointerdown", dialog, { clientX: 10, clientY: 10 });
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 }));
    await flush();
    expect(dialog.open).toBe(true);
  });

  it("lets Escape close a tooltip inside it without closing the dialog", async () => {
    vi.useFakeTimers();
    try {
      const { dialog, opener } = setup({
        component: "dialog",
        props: { id: "with-tip", title: "Share" },
        children: [example("tooltip", "icon-button")],
      });
      opener.click();
      await vi.runAllTimersAsync();
      const button = dialog.querySelector<HTMLElement>(
        ".bd-dialog__body .bd-button",
      ) as HTMLElement;
      pointer("pointerenter", button);
      await vi.advanceTimersByTimeAsync(500);
      const tip = dialog.querySelector(".bd-tooltip");
      expect(isOpen(tip)).toBe(true);
      press("Escape", button);
      expect(isOpen(tip)).toBe(false);
      await vi.runAllTimersAsync();
      expect(dialog.open).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("<bd-tooltip>", () => {
  const setup = (id = "icon-button") => {
    const { container, changes } = mount(example("tooltip", id));
    const trigger = container.querySelector(".bd-button") as HTMLButtonElement;
    const tip = container.querySelector(".bd-tooltip") as HTMLElement;
    return { container, changes, trigger, tip };
  };

  it("describes its trigger", () => {
    const { trigger, tip } = setup();
    expect(trigger.getAttribute("aria-describedby")).toBe(tip.id);
    expect(tip.getAttribute("role")).toBe("tooltip");
  });

  it("opens after the delay on hover and stays while the pointer is on it", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 60_000);
    try {
      const { trigger, tip, changes } = setup();
      pointer("pointerenter", trigger);
      await vi.advanceTimersByTimeAsync(499);
      expect(isOpen(tip)).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(isOpen(tip)).toBe(true);
      pointer("pointerleave", trigger);
      pointer("pointerenter", tip);
      await vi.advanceTimersByTimeAsync(200);
      expect(isOpen(tip)).toBe(true);
      pointer("pointerleave", tip);
      await vi.advanceTimersByTimeAsync(100);
      expect(isOpen(tip)).toBe(false);
      expect(changes).toEqual([
        { open: true, reason: "hover" },
        { open: false, reason: "hover" },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses its own delay, and opens at once right after another one closed", async () => {
    vi.useFakeTimers();
    try {
      const { trigger, tip } = setup("disabled-reason");
      pointer("pointerenter", trigger);
      await vi.advanceTimersByTimeAsync(200);
      expect(isOpen(tip)).toBe(true);
      pointer("pointerleave", trigger);
      await vi.advanceTimersByTimeAsync(100);
      pointer("pointerenter", trigger);
      expect(isOpen(tip)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens at once on keyboard focus, closes on blur and on Escape", () => {
    const { trigger, tip, changes } = setup();
    trigger.focus();
    expect(isOpen(tip)).toBe(true);
    trigger.blur();
    expect(isOpen(tip)).toBe(false);
    trigger.focus();
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(isOpen(tip)).toBe(false);
    expect(changes.map((change) => change.reason)).toEqual(["focus", "blur", "focus", "escape"]);
  });

  it("never opens for touch, and closes when the trigger is pressed", () => {
    const { trigger, tip } = setup();
    pointer("pointerenter", trigger, { pointerType: "touch" });
    expect(isOpen(tip)).toBe(false);
    trigger.focus();
    pointer("pointerdown", trigger);
    expect(isOpen(tip)).toBe(false);
  });
});
