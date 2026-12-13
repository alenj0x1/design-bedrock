import { alert, avatar, badge, kbd, progress, skeleton, spinner } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  ALERT_ICONS,
  ALERT_PASSTHROUGH,
  AVATAR_PASSTHROUGH,
  alertRole,
  avatarSrc,
  BADGE_PASSTHROUGH,
  badgeAttrs,
  formatPercent,
  ICONS,
  initials,
  isVNode,
  KBD_PASSTHROUGH,
  PROGRESS_PASSTHROUGH,
  progressRange,
  renderAlert,
  renderAvatar,
  renderKbd,
  renderProgress,
  renderSkeleton,
  renderSpinner,
  SKELETON_MAX_LINES,
  SKELETON_PASSTHROUGH,
  SPINNER_PASSTHROUGH,
  skeletonLines,
  type VNode,
} from "../src/index.ts";

/** French and German put a no-break space before the percent sign. */
const NBSP = String.fromCodePoint(0xa0);
/** A combining acute accent, and an emoji joined from two by a zero-width joiner. */
const ACUTE = String.fromCodePoint(0x301);
const TECHNOLOGIST = `👩${String.fromCodePoint(0x200d)}💻`;

/** Every element of a tree, depth first. */
function elements(node: VNode<unknown>): VNode<unknown>[] {
  return [node, ...node.children.filter(isVNode).flatMap((child) => elements(child))];
}
const byClass = (node: VNode<unknown>, name: string) =>
  elements(node).find((el) => el.attrs.class?.split(" ").includes(name));

describe("passthrough lists", () => {
  it.each([
    ["alert", ALERT_PASSTHROUGH, alert.passthrough],
    ["avatar", AVATAR_PASSTHROUGH, avatar.passthrough],
    ["badge", BADGE_PASSTHROUGH, badge.passthrough],
    ["kbd", KBD_PASSTHROUGH, kbd.passthrough],
    ["progress", PROGRESS_PASSTHROUGH, progress.passthrough],
    ["skeleton", SKELETON_PASSTHROUGH, skeleton.passthrough],
    ["spinner", SPINNER_PASSTHROUGH, spinner.passthrough],
  ])("%s keeps its list equal to the spec", (_, list, spec) => {
    expect([...list]).toEqual([...spec]);
  });
});

describe("badge", () => {
  it("writes nothing for options at their default", () => {
    expect(badgeAttrs({ tone: "neutral", variant: "soft", size: "md" })).toEqual({
      class: "bd-badge",
    });
  });

  it("reflects tone, variant and size, and passes only what the spec allows", () => {
    const attrs = badgeAttrs({ tone: "warning", variant: "solid", size: "sm" }, {
      title: "Due Friday",
      onclick: "x",
    } as never);
    expect(attrs).toEqual({
      class: "bd-badge",
      "data-bd-tone": "warning",
      "data-bd-variant": "solid",
      "data-bd-size": "sm",
      title: "Due Friday",
    });
  });
});

describe("alert", () => {
  it("takes its role from live: status when polite, alert when assertive, none when off", () => {
    expect(alertRole("polite")).toBe("status");
    expect(alertRole("assertive")).toBe("alert");
    expect(alertRole("off")).toBeUndefined();
    expect(alertRole(undefined)).toBeUndefined();
    expect(renderAlert({ live: "polite" }, []).attrs.role).toBe("status");
    expect(renderAlert({ live: "assertive" }, []).attrs.role).toBe("alert");
    expect(renderAlert({}, []).attrs.role).toBeUndefined();
  });

  it("shows the icon of its tone, decorative, unless icon is false", () => {
    for (const [tone, name] of Object.entries(ALERT_ICONS)) {
      expect(ICONS[name]).toBeDefined();
      const icon = byClass(renderAlert({ tone: tone as never }, []), "bd-alert__icon");
      expect(icon?.attrs["aria-hidden"]).toBe("true");
    }
    expect(ALERT_ICONS.success).toBe("check-circle");
    expect(byClass(renderAlert({ icon: false }, []), "bd-alert__icon")).toBeUndefined();
  });

  it("writes the title and the message as text, and no content box without children", () => {
    const node = renderAlert({ title: "<b>Saved</b>" }, ["Done"]);
    expect(byClass(node, "bd-alert__title")?.children).toEqual(["<b>Saved</b>"]);
    expect(byClass(node, "bd-alert__content")?.children).toEqual(["Done"]);
    expect(byClass(renderAlert({ title: "Saved" }, []), "bd-alert__content")).toBeUndefined();
  });

  it("adds a named ghost close button only when dismissible", () => {
    expect(byClass(renderAlert({}, []), "bd-alert__dismiss")).toBeUndefined();
    const button = byClass(renderAlert({ dismissible: true }, []), "bd-alert__dismiss");
    expect(button?.tag).toBe("button");
    expect(button?.part).toBe("dismiss");
    expect(button?.attrs).toMatchObject({
      type: "button",
      "data-bd-variant": "ghost",
      "aria-label": "Dismiss",
    });
    const cerrar = byClass(
      renderAlert({ dismissible: true, dismissLabel: "Cerrar" }, []),
      "bd-alert__dismiss",
    );
    expect(cerrar?.attrs["aria-label"]).toBe("Cerrar");
  });

  it("writes nothing for the default tone", () => {
    expect(renderAlert({ tone: "info" }, []).attrs).toEqual({ class: "bd-alert" });
    expect(renderAlert({ tone: "danger" }, []).attrs["data-bd-tone"]).toBe("danger");
  });
});

describe("spinner", () => {
  it("is a status region with a hidden label, Loading by default", () => {
    const node = renderSpinner({});
    expect(node.attrs).toEqual({ class: "bd-spinner", role: "status" });
    expect(byClass(node, "bd-spinner__label")?.children).toEqual(["Loading"]);
    expect(byClass(renderSpinner({ label: "Cargando" }), "bd-spinner__label")?.children).toEqual([
      "Cargando",
    ]);
    expect(renderSpinner({ size: "lg" }).attrs["data-bd-size"]).toBe("lg");
  });
});

describe("progress", () => {
  it("keeps max above 0 and the value within 0..max", () => {
    expect(progressRange(40, 100)).toEqual({ value: 40, max: 100 });
    expect(progressRange(140, 100)).toEqual({ value: 100, max: 100 });
    expect(progressRange(-3, 10)).toEqual({ value: 0, max: 10 });
    expect(progressRange(5, 0)).toEqual({ value: 5, max: 100 });
    expect(progressRange(null, 50)).toEqual({ value: null, max: 50 });
    expect(progressRange(Number.NaN, 50)).toEqual({ value: null, max: 50 });
  });

  it("formats the percentage in the locale and never rounds up to 100", () => {
    expect(formatPercent(40, 100, "en")).toBe("40%");
    expect(formatPercent(29, 100, "en")).toBe("29%");
    expect(formatPercent(1, 3, "en")).toBe("33%");
    expect(formatPercent(999, 1000, "en")).toBe("99%");
    expect(formatPercent(40, 100, "de")).toBe(`40${NBSP}%`);
    expect(formatPercent(40, 100, "not a locale!")).toMatch(/40/);
  });

  it("labels the bar with for and its id, and shows the value as hidden text", () => {
    const node = renderProgress({ label: "Uploading", value: 40, locale: "en" }, { id: "up" });
    const label = byClass(node, "bd-progress__label");
    const bar = byClass(node, "bd-progress__bar");
    expect(node.attrs.id).toBe("up");
    expect(bar?.tag).toBe("progress");
    expect(bar?.attrs).toMatchObject({ id: "up-bar", max: "100", value: "40" });
    expect(label?.tag).toBe("label");
    expect(label?.attrs.for).toBe("up-bar");
    const value = byClass(node, "bd-progress__value");
    expect(value?.children).toEqual(["40%"]);
    expect(value?.attrs["aria-hidden"]).toBe("true");
  });

  it("is indeterminate without a value, and uses valueText for screen readers too", () => {
    const loose = renderProgress({ label: "Preparing" }, undefined, "given");
    expect(byClass(loose, "bd-progress__bar")?.attrs).toEqual({
      class: "bd-progress__bar",
      id: "given",
      max: "100",
    });
    expect(byClass(loose, "bd-progress__value")).toBeUndefined();
    const words = renderProgress({ label: "Import", value: 3, max: 12, valueText: "3 of 12" });
    expect(byClass(words, "bd-progress__bar")?.attrs["aria-valuetext"]).toBe("3 of 12");
    expect(byClass(words, "bd-progress__value")?.children).toEqual(["3 of 12"]);
    const quiet = renderProgress({ label: "Sync", value: 1, showValue: false });
    expect(byClass(quiet, "bd-progress__value")).toBeUndefined();
  });

  it("makes a bar id when there is none", () => {
    const a = byClass(renderProgress({ label: "A" }), "bd-progress__bar")?.attrs.id;
    const b = byClass(renderProgress({ label: "B" }), "bd-progress__bar")?.attrs.id;
    expect(a).toMatch(/^bd-progress-/);
    expect(a).not.toBe(b);
  });
});

describe("avatar initials", () => {
  it.each([
    ["Ada Lovelace", "en", "AL"],
    ["Ada King Lovelace", "en", "AL"],
    ["grace", "en", "G"],
    ["  ada   lovelace  ", "en", "AL"],
    ["Íñigo Álvarez", "es", "ÍÁ"],
    [`e${ACUTE}mile zola`, "fr", `E${ACUTE}Z`],
    ["ilker yılmaz", "tr", "İY"],
    ["ilker yılmaz", "en", "IY"],
    ["(Ada) @lovelace", "en", "AL"],
    [`${TECHNOLOGIST} Dev Team`, "en", `${TECHNOLOGIST}T`],
    ["🇨🇴 Bogotá", "es", "🇨🇴B"],
    ["李 小龙", "zh", "李小"],
    ["3D Studio", "en", "3S"],
    ["", "en", ""],
    ["!!! ???", "en", ""],
  ])("%s in %s is %s", (name, locale, expected) => {
    expect(initials(name, locale)).toBe(expected);
  });

  it("keeps whole graphemes: a skin tone stays with its emoji", () => {
    expect(initials("👋🏽 Hola", "es")).toBe("👋🏽H");
  });

  it("falls back to the runtime's language for a bad locale", () => {
    expect(initials("ada lovelace", "not a locale!")).toBe("AL");
  });
});

describe("avatar", () => {
  it("accepts only http, https and relative photo URLs", () => {
    expect(avatarSrc("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(avatarSrc("/a.png")).toBe("/a.png");
    expect(avatarSrc("./a.png")).toBe("./a.png");
    expect(avatarSrc("javascript:alert(1)")).toBeUndefined();
    expect(avatarSrc("data:image/svg+xml,<svg/>")).toBeUndefined();
    expect(avatarSrc("mailto:a@b.c")).toBeUndefined();
    expect(avatarSrc(" https://x")).toBeUndefined();
  });

  it("names the initials when there is no photo", () => {
    const node = renderAvatar({ name: "Ada Lovelace", locale: "en" });
    const text = byClass(node, "bd-avatar__initials");
    expect(text?.attrs).toMatchObject({ role: "img", "aria-label": "Ada Lovelace" });
    expect(text?.children).toEqual(["AL"]);
    expect(byClass(node, "bd-avatar__image")).toBeUndefined();
  });

  it("puts the photo first with the name as alt, and hides it once it failed", () => {
    const node = renderAvatar({ name: "Ada", src: "/ada.png" });
    const image = byClass(node, "bd-avatar__image");
    expect(image?.attrs).toMatchObject({ src: "/ada.png", alt: "Ada", loading: "lazy" });
    expect(image?.part).toBe("image");
    expect(image?.attrs.hidden).toBeUndefined();
    const failed = renderAvatar({ name: "Ada", src: "/ada.png", imageFailed: true });
    expect(byClass(failed, "bd-avatar__image")?.attrs.hidden).toBe("");
  });

  it("drops an unsafe photo URL and shows the initials", () => {
    const node = renderAvatar({ name: "Ada", src: "javascript:alert(1)" });
    expect(byClass(node, "bd-avatar__image")).toBeUndefined();
  });

  it("is hidden from screen readers when decorative", () => {
    const node = renderAvatar({ name: "Ada", src: "/ada.png", decorative: true });
    expect(node.attrs["aria-hidden"]).toBe("true");
    expect(byClass(node, "bd-avatar__image")?.attrs.alt).toBe("");
    expect(byClass(node, "bd-avatar__initials")?.attrs.role).toBeUndefined();
  });

  it("reflects size and shape, nothing at their default", () => {
    expect(renderAvatar({ name: "A", shape: "circle" }).attrs).toEqual({ class: "bd-avatar" });
    expect(renderAvatar({ name: "A", shape: "square", size: "lg" }).attrs).toEqual({
      class: "bd-avatar",
      "data-bd-size": "lg",
      "data-bd-shape": "square",
    });
  });
});

describe("kbd", () => {
  it("renders a key that can hold keys", () => {
    const node = renderKbd([renderKbd(["Ctrl"]), " + ", renderKbd(["K"])], { title: "Search" });
    expect(node.tag).toBe("kbd");
    expect(node.attrs).toEqual({ class: "bd-kbd", title: "Search" });
    expect(node.children).toHaveLength(3);
  });
});

describe("skeleton", () => {
  it("is hidden from screen readers and draws whole lines from 1 to the spec's maximum", () => {
    expect(SKELETON_MAX_LINES).toBe(skeleton.options.lines.max);
    expect(skeletonLines(undefined)).toBe(1);
    expect(skeletonLines(3.7)).toBe(3);
    expect(skeletonLines(0)).toBe(1);
    expect(skeletonLines(500)).toBe(SKELETON_MAX_LINES);
    const node = renderSkeleton({ lines: 3 });
    expect(node.attrs).toEqual({ class: "bd-skeleton", "aria-hidden": "true" });
    expect(node.children).toHaveLength(3);
  });

  it("draws circles and blocks as the root, sized only when a circle", () => {
    const circle = renderSkeleton({ shape: "circle", size: "lg" });
    expect(circle.attrs).toMatchObject({ "data-bd-shape": "circle", "data-bd-size": "lg" });
    expect(circle.children).toEqual([]);
    const block = renderSkeleton({ shape: "block", size: "lg" } as never);
    expect(block.attrs["data-bd-size"]).toBeUndefined();
  });
});
