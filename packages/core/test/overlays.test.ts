import { dialog, menu, menuItem, popover, tooltip } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  addId,
  computePosition,
  createLayerStack,
  createTypeahead,
  DIALOG_PASSTHROUGH,
  dialogAttrs,
  dialogClosedBy,
  isDialogFooter,
  type Layer,
  MENU_ITEM_PASSTHROUGH,
  MENU_PASSTHROUGH,
  nextIndex,
  POPOVER_PASSTHROUGH,
  renderDialog,
  renderDialogFooter,
  renderMenu,
  renderMenuItem,
  renderPopover,
  renderTooltip,
  TOOLTIP_PASSTHROUGH,
  type VNode,
} from "../src/index.ts";

describe("nextIndex", () => {
  it("moves down and up a vertical list and wraps at the ends", () => {
    const options = { count: 3, orientation: "vertical" as const };
    expect(nextIndex(0, "ArrowDown", options)).toBe(1);
    expect(nextIndex(2, "ArrowDown", options)).toBe(0);
    expect(nextIndex(0, "ArrowUp", options)).toBe(2);
    expect(nextIndex(-1, "ArrowDown", options)).toBe(0);
    expect(nextIndex(-1, "ArrowUp", options)).toBe(2);
  });

  it("stops at the ends without loop", () => {
    const options = { count: 3, orientation: "vertical" as const, loop: false };
    expect(nextIndex(2, "ArrowDown", options)).toBe(2);
    expect(nextIndex(0, "ArrowUp", options)).toBe(0);
  });

  it("goes to the first and last enabled items with Home and End", () => {
    const disabled = (i: number) => i === 0 || i === 3;
    expect(nextIndex(2, "Home", { count: 4, disabled })).toBe(1);
    expect(nextIndex(1, "End", { count: 4, disabled })).toBe(2);
  });

  it("skips disabled items, and stays when every other item is disabled", () => {
    expect(
      nextIndex(0, "ArrowDown", { count: 3, orientation: "vertical", disabled: (i) => i === 1 }),
    ).toBe(2);
    expect(
      nextIndex(0, "ArrowDown", { count: 3, orientation: "vertical", disabled: (i) => i > 0 }),
    ).toBe(0);
    expect(nextIndex(-1, "Home", { count: 2, disabled: () => true })).toBeNull();
  });

  it("only answers to the arrows of its orientation", () => {
    expect(nextIndex(0, "ArrowRight", { count: 3, orientation: "vertical" })).toBeNull();
    expect(nextIndex(0, "ArrowDown", { count: 3, orientation: "horizontal" })).toBeNull();
    expect(nextIndex(0, "Enter", { count: 3, orientation: "vertical" })).toBeNull();
    expect(nextIndex(0, "ArrowRight", { count: 3, orientation: "both" })).toBe(1);
  });

  it("swaps Left and Right in right-to-left text", () => {
    const options = { count: 3, orientation: "horizontal" as const, dir: "rtl" as const };
    expect(nextIndex(1, "ArrowLeft", options)).toBe(2);
    expect(nextIndex(1, "ArrowRight", options)).toBe(0);
  });
});

describe("createTypeahead", () => {
  const labels = ["Rename", "Duplicate", "Delete", "Download", "Archive"];

  it("finds the next label that starts with the letter, after the current item", () => {
    const typeahead = createTypeahead({ now: () => 0 });
    expect(typeahead.type("d", labels, 0)).toBe(1);
  });

  it("cycles through items with the same letter when it is typed again", () => {
    let time = 0;
    const typeahead = createTypeahead({ now: () => time });
    expect(typeahead.type("d", labels, -1)).toBe(1);
    time += 100;
    expect(typeahead.type("d", labels, 1)).toBe(2);
    time += 100;
    expect(typeahead.type("d", labels, 2)).toBe(3);
    time += 100;
    expect(typeahead.type("d", labels, 3)).toBe(1);
  });

  it("matches several letters typed quickly, and starts over after the timeout", () => {
    let time = 0;
    const typeahead = createTypeahead({ now: () => time, timeout: 500 });
    expect(typeahead.type("d", labels, -1)).toBe(1);
    time += 200;
    expect(typeahead.type("o", labels, 1)).toBe(3);
    time += 600;
    expect(typeahead.type("a", labels, 3)).toBe(4);
  });

  it("ignores case and surrounding spaces, and answers -1 when nothing matches", () => {
    const typeahead = createTypeahead({ now: () => 0 });
    expect(typeahead.type("R", ["  rename  "], -1)).toBe(0);
    typeahead.reset();
    expect(typeahead.type("z", labels, 0)).toBe(-1);
  });
});

describe("computePosition", () => {
  const viewport = { width: 800, height: 600 };
  const floating = { width: 200, height: 100 };
  const anchor = { x: 300, y: 250, width: 80, height: 32 };
  const at = (placement: Parameters<typeof computePosition>[0]["placement"], extra = {}) =>
    computePosition({ anchor, floating, viewport, placement, offset: 8, ...extra });

  it("places the panel on each side, centered or aligned with an edge", () => {
    expect(at("bottom")).toEqual({ x: 240, y: 290, placement: "bottom" });
    expect(at("bottom-start")).toEqual({ x: 300, y: 290, placement: "bottom-start" });
    expect(at("bottom-end")).toEqual({ x: 180, y: 290, placement: "bottom-end" });
    expect(at("top")).toEqual({ x: 240, y: 142, placement: "top" });
    expect(at("start")).toEqual({ x: 92, y: 216, placement: "start" });
    expect(at("end-start")).toEqual({ x: 388, y: 250, placement: "end-start" });
  });

  it("mirrors start and end in right-to-left text", () => {
    expect(at("bottom-start", { dir: "rtl" }).x).toBe(180);
    expect(at("start", { dir: "rtl" }).x).toBe(388);
  });

  it("flips to the other side when there is no room", () => {
    const low = { ...anchor, y: 540 };
    const result = computePosition({
      anchor: low,
      floating,
      viewport,
      placement: "bottom",
      offset: 8,
    });
    expect(result.placement).toBe("top");
    expect(result.y).toBe(432);
    const edge = { ...anchor, x: 10 };
    expect(
      computePosition({ anchor: edge, floating, viewport, placement: "start-end", offset: 8 })
        .placement,
    ).toBe("end-end");
  });

  it("stays on its side when the other has even less room", () => {
    const tall = { width: 200, height: 400 };
    const lower = { ...anchor, y: 350 };
    const result = computePosition({
      anchor: lower,
      floating: tall,
      viewport,
      placement: "top",
      offset: 8,
    });
    expect(result.placement).toBe("top");
  });

  it("shifts along the anchor to stay inside the viewport", () => {
    const corner = { x: 760, y: 20, width: 30, height: 30 };
    const result = computePosition({
      anchor: corner,
      floating,
      viewport,
      placement: "bottom",
      offset: 8,
    });
    expect(result.x).toBe(800 - 200 - 8);
    const left = computePosition({
      anchor: { ...corner, x: 0 },
      floating,
      viewport,
      placement: "bottom-end",
      offset: 8,
    });
    expect(left.x).toBe(8);
  });
});

describe("createLayerStack", () => {
  const layer = (name: string, overrides: Partial<Layer> = {}): Layer & { name: string } => ({
    name,
    contains: (node) => node === name,
    closeOnEscape: true,
    closeOnOutside: true,
    dismiss: () => {},
    ...overrides,
  });

  it("gives Escape to the top layer only", () => {
    const stack = createLayerStack<ReturnType<typeof layer>>();
    const dialogLayer = layer("dialog");
    const menuLayer = layer("menu");
    stack.push(dialogLayer);
    stack.push(menuLayer);
    expect(stack.escape()).toBe(menuLayer);
    stack.remove(menuLayer);
    expect(stack.escape()).toBe(dialogLayer);
    expect(stack.size).toBe(1);
  });

  it("closes only the top layer on a press outside it", () => {
    const stack = createLayerStack<ReturnType<typeof layer>>();
    const lower = layer("lower");
    const upper = layer("upper");
    stack.push(lower);
    stack.push(upper);
    expect(stack.outside("page")).toEqual([upper]);
    expect(stack.outside("upper")).toEqual([]);
    expect(stack.outside("lower")).toEqual([upper]);
  });

  it("keeps a layer that does not close on outside presses, and shields the ones below", () => {
    const stack = createLayerStack<ReturnType<typeof layer>>();
    stack.push(layer("lower"));
    stack.push(layer("modal", { closeOnOutside: false }));
    expect(stack.outside("page")).toEqual([]);
  });

  it("lets a press go through transient layers such as tooltips", () => {
    const stack = createLayerStack<ReturnType<typeof layer>>();
    const menuLayer = layer("menu");
    const tip = layer("tip", { transient: true });
    stack.push(menuLayer);
    stack.push(tip);
    expect(stack.outside("page")).toEqual([tip, menuLayer]);
    expect(stack.outside("menu")).toEqual([tip]);
    expect(stack.outside("tip")).toEqual([]);
  });

  it("moves a layer pushed again to the top", () => {
    const stack = createLayerStack<ReturnType<typeof layer>>();
    const a = layer("a");
    stack.push(a);
    stack.push(layer("b"));
    stack.push(a);
    expect(stack.top()).toBe(a);
    expect(stack.size).toBe(2);
  });
});

describe("passthrough lists", () => {
  it("are equal to the specs", () => {
    expect([...DIALOG_PASSTHROUGH]).toEqual([...dialog.passthrough]);
    expect([...POPOVER_PASSTHROUGH]).toEqual([...popover.passthrough]);
    expect([...MENU_PASSTHROUGH]).toEqual([...menu.passthrough]);
    expect([...MENU_ITEM_PASSTHROUGH]).toEqual([...menuItem.passthrough]);
    expect([...TOOLTIP_PASSTHROUGH]).toEqual([...tooltip.passthrough]);
  });
});

const find = (node: VNode<never>, className: string): VNode<never> | undefined => {
  if (node.attrs.class?.split(" ").includes(className)) return node;
  for (const child of node.children) {
    if (typeof child === "object") {
      const found = find(child, className);
      if (found) return found;
    }
  }
  return undefined;
};

describe("dialog", () => {
  it("writes nothing for options at their default", () => {
    expect(dialogAttrs({ title: "Rename" }, "d")).toEqual({
      class: "bd-dialog",
      id: "d",
      "aria-labelledby": "d-title",
    });
  });

  it("maps the close options to closedby", () => {
    expect(dialogClosedBy({})).toBeNull();
    expect(dialogClosedBy({ closeOnOutsideClick: true })).toBe("any");
    expect(dialogClosedBy({ closeOnEscape: false })).toBe("none");
    expect(dialogClosedBy({ modal: false })).toBe("closerequest");
    expect(dialogClosedBy({ closeOnOutsideClick: true, role: "alertdialog" })).toBeNull();
  });

  it("names itself with the title and describes itself with the description", () => {
    const node = renderDialog(
      { title: "Delete?", description: "It cannot be undone.", role: "alertdialog" },
      [],
      { id: "x" },
    );
    expect(node.tag).toBe("bd-dialog");
    const element = node.children[0] as VNode<never>;
    expect(element.attrs).toMatchObject({
      role: "alertdialog",
      "aria-labelledby": "x-title",
      "aria-describedby": "x-description",
    });
    expect(find(node, "bd-dialog__title")?.attrs.id).toBe("x-title");
    expect(find(node, "bd-dialog__description")?.attrs.id).toBe("x-description");
  });

  it("has a labelled close button that runs command=close, unless turned off", () => {
    const close = find(
      renderDialog({ title: "T", closeLabel: "Cerrar" }, [], { id: "x" }),
      "bd-dialog__close",
    );
    expect(close?.attrs).toMatchObject({
      "aria-label": "Cerrar",
      commandfor: "x",
      command: "close",
    });
    expect(
      find(renderDialog({ title: "T", closeButton: false }, []), "bd-dialog__close"),
    ).toBeUndefined();
  });

  it("puts the footer after the body", () => {
    const footer = renderDialogFooter(["OK"]);
    expect(isDialogFooter(footer)).toBe(true);
    const node = renderDialog({ title: "T" }, ["Body"], { id: "x" }, footer);
    const element = node.children[0] as VNode<never>;
    expect(element.children.map((child) => (child as VNode<never>).attrs.class)).toEqual([
      "bd-dialog__header",
      "bd-dialog__body",
      "bd-dialog__footer",
    ]);
  });
});

describe("menus and popovers", () => {
  it("renders a menu button with its popup", () => {
    const node = renderMenu({ label: "Actions" }, [], { id: "m" });
    const [trigger, list] = node.children as VNode<never>[];
    expect(trigger?.attrs).toMatchObject({
      id: "m-trigger",
      "aria-haspopup": "menu",
      "aria-expanded": "false",
      "aria-controls": "m",
      commandfor: "m",
      command: "toggle-popover",
    });
    expect(list?.attrs).toMatchObject({
      role: "menu",
      popover: "auto",
      "aria-labelledby": "m-trigger",
      tabindex: "-1",
    });
    expect(list?.attrs["data-bd-placement"]).toBeUndefined();
  });

  it("uses the label as the name of an icon-only trigger", () => {
    const node = renderMenu({ label: "More", icon: "dots", iconOnly: true }, [], { id: "m" });
    const trigger = node.children[0] as VNode<never>;
    expect(trigger.attrs["aria-label"]).toBe("More");
    expect(trigger.children).toHaveLength(1);
  });

  it("renders checkable items with aria-checked and disabled ones with aria-disabled", () => {
    const check = renderMenuItem({ kind: "checkbox" }, ["Grid"]);
    expect(check.attrs).toMatchObject({
      role: "menuitemcheckbox",
      "aria-checked": "false",
      tabindex: "-1",
    });
    const link = renderMenuItem({ as: "a", href: "/x", disabled: true }, ["Open"]);
    expect(link.attrs.href).toBeUndefined();
    expect(link.attrs["aria-disabled"]).toBe("true");
    expect(renderMenuItem({}, ["Rename"]).attrs["aria-checked"]).toBeUndefined();
  });

  it("writes the placement only when it is not the default", () => {
    const panel = (node: VNode<never>) => node.children[1] as VNode<never>;
    expect(
      panel(renderPopover({ label: "P", placement: "bottom" }, [])).attrs["data-bd-placement"],
    ).toBeUndefined();
    expect(
      panel(renderPopover({ label: "P", placement: "top-end" }, [])).attrs["data-bd-placement"],
    ).toBe("top-end");
  });
});

describe("tooltip", () => {
  it("describes its trigger, keeping the ids it had", () => {
    const button: VNode<never> = {
      tag: "button",
      attrs: { "aria-describedby": "hint" },
      children: [],
    };
    const node = renderTooltip({ content: "Copy" }, [button], { id: "t" });
    expect((node.children[0] as VNode<never>).attrs["aria-describedby"]).toBe("hint t");
    expect((node.children[1] as VNode<never>).attrs).toEqual({
      class: "bd-tooltip",
      id: "t",
      role: "tooltip",
      popover: "manual",
    });
    expect(addId("a t", "t")).toBe("a t");
  });

  it("writes the open delay only when it is not the default", () => {
    const tip = (delay: number) =>
      (renderTooltip({ content: "C", openDelay: delay }, []).children[0] as VNode<never>).attrs;
    expect(tip(500)["data-bd-open-delay"]).toBeUndefined();
    expect(tip(200)["data-bd-open-delay"]).toBe("200");
  });
});
