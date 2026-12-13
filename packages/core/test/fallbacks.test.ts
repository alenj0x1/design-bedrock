// @vitest-environment jsdom
// jsdom has no Popover API, invoker commands, anchor positioning or showModal, so these tests run
// the fallbacks themselves. Dialog methods are stubbed with the minimum the code calls, and
// CSS.supports, which says yes to any declaration in jsdom, answers like a browser without anchor
// positioning.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  hidePopover,
  installInvokerShim,
  isBackdropPress,
  isPopoverOpen,
  mountAnchor,
  showPopover,
  supportsAnchorPositioning,
  supportsInvokers,
  supportsPopover,
  togglePopover,
} from "../src/index.ts";

beforeAll(() => {
  vi.spyOn(CSS, "supports").mockReturnValue(false);
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement, value?: string) {
    if (!this.open) return;
    if (value !== undefined) this.returnValue = value;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  document.body.replaceChildren();
});

const html = (markup: string) => {
  document.body.innerHTML = markup;
};
const byId = (id: string) => document.getElementById(id) as HTMLElement;

describe("the environment", () => {
  it("lacks the features, so the fallbacks run", () => {
    html('<div id="p" popover></div>');
    expect(supportsPopover(byId("p"))).toBe(false);
    expect(supportsInvokers(document)).toBe(false);
    expect(supportsAnchorPositioning(document)).toBe(false);
  });
});

describe("popover fallback", () => {
  it("marks the open panel and fires beforetoggle and toggle with their states", () => {
    html('<div id="p" popover="auto"></div>');
    const panel = byId("p");
    const events: string[] = [];
    for (const type of ["beforetoggle", "toggle"]) {
      panel.addEventListener(type, (event) => {
        const { oldState, newState } = event as Event & { oldState: string; newState: string };
        events.push(`${type}:${oldState}>${newState}`);
      });
    }
    showPopover(panel);
    expect(isPopoverOpen(panel)).toBe(true);
    expect(panel.hasAttribute("data-bd-popover-open")).toBe(true);
    hidePopover(panel);
    expect(isPopoverOpen(panel)).toBe(false);
    expect(events).toEqual([
      "beforetoggle:closed>open",
      "toggle:closed>open",
      "beforetoggle:open>closed",
      "toggle:open>closed",
    ]);
  });

  it("does not open when beforetoggle is cancelled", () => {
    html('<div id="p" popover></div>');
    const panel = byId("p");
    panel.addEventListener("beforetoggle", (event) => event.preventDefault());
    togglePopover(panel);
    expect(isPopoverOpen(panel)).toBe(false);
  });

  it("closes other auto panels, but not the one that holds the new one's trigger", () => {
    html(`
      <div id="a" popover="auto"><button id="inner">Open b</button></div>
      <div id="b" popover="auto"></div>
      <div id="c" popover="auto"></div>
      <div id="tip" popover="manual"></div>`);
    showPopover(byId("a"));
    showPopover(byId("tip"));
    showPopover(byId("b"), byId("inner"));
    expect(isPopoverOpen(byId("a"))).toBe(true);
    showPopover(byId("c"));
    expect(isPopoverOpen(byId("a"))).toBe(false);
    expect(isPopoverOpen(byId("b"))).toBe(false);
    expect(isPopoverOpen(byId("tip"))).toBe(true);
  });
});

describe("invoker command shim", () => {
  installInvokerShim(document);

  it("fires a cancelable command event with the command and its source", () => {
    html('<button id="b" commandfor="p" command="--refresh">Go</button><div id="p"></div>');
    const listener = vi.fn((event: Event) => {
      const { command, source } = event as Event & { command: string; source: Element };
      expect(command).toBe("--refresh");
      expect(source).toBe(byId("b"));
    });
    byId("p").addEventListener("command", listener);
    byId("b").click();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("toggles popovers and opens and closes dialogs", () => {
    html(`
      <button id="t" commandfor="p" command="toggle-popover">Toggle</button>
      <div id="p" popover></div>
      <button id="open" commandfor="d" command="show-modal">Open</button>
      <dialog id="d"><button id="close" commandfor="d" command="close" value="done">Close</button></dialog>`);
    byId("t").click();
    expect(isPopoverOpen(byId("p"))).toBe(true);
    byId("t").click();
    expect(isPopoverOpen(byId("p"))).toBe(false);
    const dialog = byId("d") as HTMLDialogElement;
    byId("open").click();
    expect(dialog.open).toBe(true);
    byId("close").click();
    expect(dialog.open).toBe(false);
    expect(dialog.returnValue).toBe("done");
  });

  it("runs request-close as a cancelable cancel event", () => {
    html(
      `<dialog id="d" open><button id="r" commandfor="d" command="request-close">X</button></dialog>`,
    );
    const dialog = byId("d") as HTMLDialogElement;
    dialog.addEventListener("cancel", (event) => event.preventDefault(), { once: true });
    byId("r").click();
    expect(dialog.open).toBe(true);
    byId("r").click();
    expect(dialog.open).toBe(false);
  });

  it("does nothing when the command event is cancelled or the button is disabled", () => {
    html(`
      <button id="t" commandfor="p" command="show-popover">Show</button>
      <button id="off" commandfor="p" command="show-popover" disabled>Show</button>
      <div id="p" popover></div>`);
    byId("off").click();
    expect(isPopoverOpen(byId("p"))).toBe(false);
    byId("p").addEventListener("command", (event) => event.preventDefault(), { once: true });
    byId("t").click();
    expect(isPopoverOpen(byId("p"))).toBe(false);
  });
});

describe("anchor positioning fallback", () => {
  it("places the open panel next to the trigger with position: fixed", () => {
    html(`
      <button id="t">Trigger</button>
      <div id="p" popover style="--_bd-offset: 4px"></div>`);
    const trigger = byId("t");
    const panel = byId("p");
    trigger.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 100, y: 50, width: 80, height: 30 });
    Object.defineProperties(panel, {
      offsetWidth: { value: 120 },
      offsetHeight: { value: 60 },
    });
    Object.defineProperties(document.documentElement, {
      clientWidth: { value: 1000, configurable: true },
      clientHeight: { value: 800, configurable: true },
    });
    const anchor = mountAnchor(panel, trigger, "bottom-start");
    showPopover(panel);
    anchor.start();
    expect(panel.style.position).toBe("fixed");
    expect(panel.style.left).toBe("100px");
    expect(panel.style.top).toBe("84px");
    anchor.destroy();
    expect(panel.style.left).toBe("");
  });

  it("reads an offset token written in rem", () => {
    html('<button id="t">T</button><div id="p" popover style="--_bd-offset: 0.5rem"></div>');
    byId("t").getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 100, y: 50, width: 80, height: 30 });
    const anchor = mountAnchor(byId("p"), byId("t"), "bottom-start");
    showPopover(byId("p"));
    anchor.start();
    expect(byId("p").style.top).toBe("88px");
    anchor.destroy();
  });

  it("hides the panel until it is placed", () => {
    html('<button id="t">T</button><div id="p" popover></div>');
    const anchor = mountAnchor(byId("p"), byId("t"), "bottom");
    showPopover(byId("p"));
    expect(byId("p").style.visibility).toBe("hidden");
    anchor.start();
    expect(byId("p").style.visibility).toBe("");
  });
});

describe("closedby fallback", () => {
  it("tells a press on the backdrop from one inside the dialog", () => {
    html('<dialog id="d" open><p id="inside">Text</p></dialog>');
    const dialog = byId("d") as HTMLDialogElement;
    dialog.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 100, y: 100, width: 300, height: 200 });
    const press = (target: Element, x: number, y: number) => {
      const event = new MouseEvent("click", { clientX: x, clientY: y, bubbles: true });
      Object.defineProperty(event, "target", { value: target });
      return isBackdropPress(dialog, event);
    };
    expect(press(dialog, 20, 20)).toBe(true);
    expect(press(dialog, 150, 150)).toBe(false);
    expect(press(byId("inside"), 20, 20)).toBe(false);
  });
});
