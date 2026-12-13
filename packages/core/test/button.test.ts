import { button, ICON_NAMES, icon } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import { BUTTON_PASSTHROUGH, buttonAttrs, ICONS, renderButton, renderIcon } from "../src/index.ts";

describe("buttonAttrs", () => {
  it("keeps its passthrough list equal to the spec", () => {
    expect([...BUTTON_PASSTHROUGH]).toEqual([...button.passthrough]);
  });

  it("writes nothing for options at their default, and type=button", () => {
    expect(buttonAttrs({})).toEqual({ class: "bd-button", type: "button" });
    expect(buttonAttrs({ variant: "outline", tone: "neutral", fullWidth: false })).toEqual({
      class: "bd-button",
      type: "button",
    });
  });

  it("reflects variant, tone, size and full width", () => {
    expect(buttonAttrs({ variant: "solid", tone: "accent", size: "lg", fullWidth: true })).toEqual({
      class: "bd-button",
      type: "button",
      "data-bd-variant": "solid",
      "data-bd-tone": "accent",
      "data-bd-size": "lg",
      "data-bd-full-width": "",
    });
  });

  it("disables natively, or with aria-disabled when it stays focusable", () => {
    expect(buttonAttrs({ disabled: true }).disabled).toBe("");
    const focusable = buttonAttrs({ disabled: true, focusableWhenDisabled: true });
    expect(focusable.disabled).toBeUndefined();
    expect(focusable["aria-disabled"]).toBe("true");
  });

  it("keeps focus while loading", () => {
    const attrs = buttonAttrs({ loading: true, disabled: true });
    expect(attrs["data-bd-loading"]).toBe("");
    expect(attrs["aria-disabled"]).toBe("true");
    expect(attrs.disabled).toBeUndefined();
  });

  it("is a toggle only when pressed is a boolean", () => {
    expect(buttonAttrs({ pressed: false })["aria-pressed"]).toBe("false");
    expect(buttonAttrs({ pressed: null })["aria-pressed"]).toBeUndefined();
  });

  it("renders a link without type or disabled", () => {
    const node = renderButton({ as: "a", href: "/new", disabled: true } as never, ["New"]);
    expect(node.tag).toBe("a");
    expect(node.attrs).toEqual({ class: "bd-button", href: "/new" });
  });

  it("passes only the attributes the spec allows", () => {
    const attrs = buttonAttrs({}, { "aria-label": "Close", onclick: "x", style: "x" } as never);
    expect(attrs).toEqual({ class: "bd-button", type: "button", "aria-label": "Close" });
  });
});

describe("icons", () => {
  it("has a drawing for every icon name of the spec, and no other", () => {
    expect(Object.keys(ICONS).sort()).toEqual([...ICON_NAMES].sort());
    expect(icon.options.name.values).toEqual(ICON_NAMES);
  });

  it("is decorative without a label and an image with one", () => {
    expect(renderIcon({ name: "x" }).attrs["aria-hidden"]).toBe("true");
    const labelled = renderIcon({ name: "x", label: "Close" }).attrs;
    expect(labelled.role).toBe("img");
    expect(labelled["aria-label"]).toBe("Close");
    expect(labelled["aria-hidden"]).toBeUndefined();
  });

  it("mirrors only directional icons", () => {
    expect(renderIcon({ name: "chevron-right" }).attrs["data-bd-flip"]).toBe("");
    expect(renderIcon({ name: "plus" }).attrs["data-bd-flip"]).toBeUndefined();
  });
});
