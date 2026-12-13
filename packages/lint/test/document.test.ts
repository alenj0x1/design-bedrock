import { describe, expect, it } from "vitest";
import { jsonPositions } from "../src/document.ts";
import { type Finding, lintDocument } from "../src/index.ts";

const at = (findings: Finding[]) =>
  findings.map((f) => `${f.rule} ${f.line}:${f.column} ${f.path ?? ""}`.trim());
const doc = (root: unknown) => JSON.stringify({ version: 1, root }, null, 2);

describe("lintDocument", () => {
  it("accepts a valid document, as text or as an object", () => {
    const valid = {
      version: 1,
      title: "Sign in",
      root: { component: "button", props: { variant: "solid", tone: "accent" }, children: ["Go"] },
    };
    expect(lintDocument(valid)).toEqual([]);
    expect(lintDocument(JSON.stringify(valid))).toEqual([]);
  });

  it("reports what parseDocument rejects, at the value it names", () => {
    const findings = lintDocument(doc({ component: "button", props: { variant: "primary" } }));
    expect(at(findings)).toEqual(["document/invalid 6:18 root.props.variant"]);
    expect(findings[0]?.message).toContain("must be one of solid, soft, outline, ghost");
  });

  it("points a missing value at the closest one around it", () => {
    const findings = lintDocument(doc({ component: "icon" }));
    expect(at(findings)).toEqual(["document/invalid 3:11 root.props.name"]);
  });

  it("reports text that is not JSON", () => {
    const findings = lintDocument('{"version": 1, "root": ');
    expect(at(findings)).toEqual(["document/invalid 1:1"]);
    expect(findings[0]?.message).toMatch(/^The document is not JSON/);
  });

  it("reads a document with a byte order mark", () => {
    expect(lintDocument(`﻿${doc({ component: "button", children: ["Go"] })}`)).toEqual([]);
  });

  it("gives line 0 for a document passed as an object", () => {
    const findings = lintDocument({ version: 1, root: { component: "button" } });
    expect(findings).toEqual([
      {
        rule: "button/accessible-name",
        level: "error",
        message: "An icon-only button needs aria-label or aria-labelledby.",
        line: 0,
        column: 0,
        path: "root",
      },
    ]);
  });
});

describe("lintDocument spec rules", () => {
  it("reports an icon-only button without a name", () => {
    const icon = { component: "icon", props: { name: "x" } };
    expect(at(lintDocument(doc({ component: "button", children: [icon] })))).toEqual([
      "button/accessible-name 3:11 root",
    ]);
    expect(
      lintDocument(
        doc({ component: "button", props: { "aria-label": "Close" }, children: [icon] }),
      ),
    ).toEqual([]);
    expect(
      lintDocument(
        doc({
          component: "button",
          children: [{ component: "icon", props: { name: "x", label: "Close" } }],
        }),
      ),
    ).toEqual([]);
  });

  it("reports a link button without href", () => {
    expect(
      at(lintDocument(doc({ component: "button", props: { as: "a" }, children: ["Go"] }))),
    ).toEqual(["button/link-needs-href 3:11 root"]);
    expect(
      lintDocument(
        doc({ component: "button", props: { as: "a", href: "/next" }, children: ["Go"] }),
      ),
    ).toEqual([]);
  });

  it("accepts one solid accent button", () => {
    expect(
      lintDocument({
        version: 1,
        root: {
          component: "button",
          props: { variant: "solid", tone: "accent" },
          children: ["Save"],
        },
      }),
    ).toEqual([]);
  });
});

describe("lintDocument field rules", () => {
  const field = (props: Record<string, unknown>) => ({ component: "field", props });
  const rules = (root: unknown) => lintDocument({ version: 1, root }).map((f) => f.rule);

  it("reports a placeholder that repeats the label", () => {
    expect(rules(field({ label: "Email", placeholder: " email: " }))).toEqual([
      "field/placeholder-as-label",
    ]);
    expect(rules(field({ label: "Email", placeholder: "name@example.com" }))).toEqual([]);
  });

  it("warns about an invalid field without a message", () => {
    expect(rules(field({ label: "Email", invalid: true }))).toEqual([
      "field/invalid-needs-message",
    ]);
    expect(rules(field({ label: "Email", invalid: true, errorMessage: "Add an @" }))).toEqual([]);
  });
});

describe("lintDocument form control rules", () => {
  const rules = (root: unknown) => lintDocument({ version: 1, root }).map((f) => f.rule);
  const radio = (value: string) => ({ component: "radio", props: { value }, children: [value] });
  const group = (props: Record<string, unknown>, count: number) => ({
    component: "radio-group",
    props: { legend: "Plan", name: "plan", ...props },
    children: Array.from({ length: count }, (_, i) => radio(`p${i}`)),
  });
  const option = (label: string, props: Record<string, unknown> = {}) => ({
    component: "option",
    props: { label, ...props },
  });
  const select = (props: Record<string, unknown>, children: unknown[]) => ({
    component: "select",
    props: { label: "Country", ...props },
    children,
  });
  const many = Array.from({ length: 8 }, (_, i) => option(`Option ${i}`));

  it("needs a name on checkboxes, switches and radios", () => {
    expect(rules({ component: "checkbox" })).toEqual(["checkbox/accessible-name"]);
    expect(rules({ component: "switch", props: { "aria-label": "Wi-Fi" } })).toEqual([]);
    expect(rules({ component: "checkbox", children: ["Remember me"] })).toEqual([]);
  });

  it("puts radios in a radio group and options in a select", () => {
    expect(rules(radio("a"))).toEqual(["radio/in-group"]);
    expect(rules(option("Spain"))).toEqual(["option/in-select"]);
    expect(rules(group({}, 2))).toEqual([]);
  });

  it("wants between two and seven radios", () => {
    expect(rules(group({}, 1))).toEqual(["radio-group/enough-choices"]);
    expect(rules(group({}, 8))).toEqual(["radio-group/too-many-choices"]);
  });

  it("wants the value of a radio group to be one of its radios", () => {
    expect(rules(group({ value: "p1" }, 3))).toEqual([]);
    expect(rules(group({ value: "gold" }, 3))).toEqual(["radio-group/value-matches"]);
  });

  it("allows one selected option", () => {
    const two = [option("A", { selected: true }), option("B", { selected: true }), ...many];
    expect(rules(select({}, two))).toEqual(["select/one-selected"]);
  });

  it("puts a placeholder first, and only in a required select", () => {
    const placeholder = option("Choose one", { placeholder: true });
    expect(rules(select({ required: true }, [placeholder, ...many]))).toEqual([]);
    expect(rules(select({ required: true }, [...many, placeholder]))).toEqual([
      "select/placeholder-first",
    ]);
    expect(rules(select({}, [placeholder, ...many]))).toEqual(["select/placeholder-first"]);
  });

  it("suggests radios for a few short options", () => {
    expect(rules(select({}, [option("Small"), option("Large")]))).toEqual(["select/few-options"]);
    expect(rules(select({}, many))).toEqual([]);
    expect(rules(select({}, [option("A"), option("A very long option label here")]))).toEqual([]);
  });
});

describe("lintDocument display rules", () => {
  const rules = (root: unknown) => lintDocument({ version: 1, root }).map((f) => f.rule);

  it("keeps badges short and says their meaning in words", () => {
    expect(rules({ component: "badge", children: ["New"] })).toEqual([]);
    expect(rules({ component: "badge", children: ["Waiting for the review"] })).toEqual([
      "badge/short",
    ]);
    expect(
      rules({
        component: "badge",
        props: { tone: "danger" },
        children: [{ component: "icon", props: { name: "x" } }],
      }),
    ).toEqual(["badge/not-only-color"]);
    expect(rules({ component: "badge", props: { tone: "danger" }, children: ["Failed"] })).toEqual(
      [],
    );
  });

  it("warns about an assertive alert in a document, which shows on load", () => {
    expect(
      rules({
        component: "alert",
        props: { tone: "danger", live: "assertive" },
        children: ["Lost"],
      }),
    ).toEqual(["alert/assertive-on-load"]);
    expect(rules({ component: "alert", props: { live: "polite" }, children: ["Saved"] })).toEqual(
      [],
    );
  });
});

describe("jsonPositions", () => {
  it("finds every value by its document path", () => {
    const text = '{"a": [1, {"b": "x"}], "c": {"d": null}, "e": []}';
    const positions = jsonPositions(text);
    expect(Object.fromEntries(positions)).toEqual({
      "": 0,
      a: 6,
      "a[0]": 7,
      "a[1]": 10,
      "a[1].b": 16,
      c: 28,
      "c.d": 34,
      e: 46,
    });
  });

  it("stops at deep nesting and broken text without throwing", () => {
    expect(() => jsonPositions("[".repeat(100_000))).not.toThrow();
    expect(() => jsonPositions('{"a": }')).not.toThrow();
  });
});

describe("lintDocument navigation and structure rules", () => {
  const rules = (root: unknown) => lintDocument({ version: 1, root }).map((f) => f.rule);
  const panel = (label: string, value?: string) => ({
    component: "tab-panel",
    props: value === undefined ? { label } : { label, value },
    children: [label],
  });

  it("asks tabs for two panels with their own values, and panels for tabs", () => {
    const tabs = (...children: unknown[]) => ({
      component: "tabs",
      props: { label: "Account" },
      children,
    });
    expect(rules(tabs(panel("Profile"), panel("Security")))).toEqual([]);
    expect(rules(tabs(panel("Profile")))).toEqual(["tabs/one-panel"]);
    expect(rules(tabs(panel("Profile", "a"), panel("Security", "a")))).toEqual([
      "tabs/unique-values",
    ]);
    expect(rules({ component: "card", children: [panel("Profile")] })).toEqual([
      "tab-panel/inside-tabs",
    ]);
  });

  it("asks links to say where they go and to keep the underline in text", () => {
    const link = (text: string, props: Record<string, string> = {}) => ({
      component: "link",
      props: { href: "/billing", ...props },
      children: [text],
    });
    expect(rules(link("Billing settings"))).toEqual([]);
    expect(rules(link("Click here"))).toEqual(["link/purpose"]);
    expect(rules(link("Read more…"))).toEqual(["link/purpose"]);
    expect(
      rules({ component: "text", children: ["See ", link("billing", { underline: "hover" })] }),
    ).toEqual(["link/underline-in-text"]);
    expect(rules({ component: "text", children: ["See ", link("billing")] })).toEqual([]);
  });

  it("keeps cards flat and gives a section card a title", () => {
    const card = (props: Record<string, string>, ...children: unknown[]) => ({
      component: "card",
      props,
      children,
    });
    const words = { component: "text", children: ["Text"] };
    expect(
      rules(card({}, { component: "stack", children: [card({ title: "Inner" }, words)] })),
    ).toEqual(["card/no-nesting"]);
    expect(rules(card({ as: "section" }, words))).toEqual(["card/section-title"]);
    expect(rules(card({ as: "section", title: "Plan" }, words))).toEqual([]);
    expect(
      rules(
        card(
          { as: "section" },
          { component: "stack", children: [{ component: "heading", children: ["Plan"] }] },
        ),
      ),
    ).toEqual([]);
  });

  it("asks a form stack for an action, and repeated landmarks for names", () => {
    const stack = (props: Record<string, string>) => ({
      component: "stack",
      props,
      children: [{ component: "text", children: ["x"] }],
    });
    expect(rules(stack({ as: "form", action: "/save" }))).toEqual([]);
    expect(rules(stack({ as: "form" }))).toEqual(["stack/form-action"]);
    expect(rules({ component: "stack", children: [stack({ as: "nav" })] })).toEqual([]);
    expect(
      rules({
        component: "stack",
        children: [stack({ as: "nav" }), stack({ as: "nav", "aria-label": "Pages" })],
      }),
    ).toEqual(["stack/landmark-name"]);
  });

  it("keeps one h1 and no skipped levels", () => {
    const heading = (level: number) => ({
      component: "heading",
      props: { level },
      children: ["Title"],
    });
    const page = (...levels: number[]) => ({
      component: "stack",
      children: levels.map(heading),
    });
    expect(rules(page(1, 2, 3, 2, 3))).toEqual([]);
    expect(rules(page(1, 2, 1))).toEqual(["heading/one-h1"]);
    expect(rules(page(1, 2, 4))).toEqual(["heading/skipped-level"]);
    expect(rules(page(2, 3))).toEqual([]);
  });
});

describe("lintDocument overlay rules", () => {
  const rules = (root: unknown) => lintDocument({ version: 1, root }).map((f) => f.rule);

  it("checks dialog alert actions and one main action in its footer", () => {
    expect(
      rules({
        component: "dialog",
        props: { title: "Delete?", role: "alertdialog", closeButton: false },
        children: ["Are you sure?"],
      }),
    ).toEqual(["dialog/alert-needs-actions"]);
    expect(
      rules({
        component: "dialog",
        props: { title: "Confirm" },
        children: [
          {
            component: "dialog-footer",
            children: [
              { component: "button", props: { variant: "solid" }, children: ["One"] },
              { component: "button", props: { variant: "solid" }, children: ["Two"] },
            ],
          },
        ],
      }),
    ).toEqual(["dialog/one-main-action"]);
  });

  it("checks menu and popover triggers, navigation menus and menu item links", () => {
    expect(
      rules({
        component: "menu",
        props: { label: "More", iconOnly: true },
        children: [{ component: "menu-item", children: ["Edit"] }],
      }),
    ).toEqual(["menu/icon-only-needs-icon"]);
    expect(
      rules({
        component: "menu",
        props: { label: "Pages" },
        children: [{ component: "menu-item", props: { as: "a", href: "/a" }, children: ["A"] }],
      }),
    ).toEqual(["menu/not-for-navigation"]);
    expect(
      rules({
        component: "menu",
        props: { label: "Actions" },
        children: [
          { component: "menu-item", children: ["Edit"] },
          { component: "menu-item", props: { as: "a" }, children: ["Broken"] },
        ],
      }),
    ).toEqual(["menu-item/link-needs-href"]);
    expect(
      rules({
        component: "popover",
        props: { label: "Help", iconOnly: true },
        children: ["Details"],
      }),
    ).toEqual(["popover/icon-only-needs-icon"]);
  });

  it("checks tooltip trigger count, name and disabled state", () => {
    expect(
      rules({
        component: "tooltip",
        props: { content: "Copy" },
        children: [
          {
            component: "button",
            props: { variant: "ghost" },
            children: [{ component: "icon", props: { name: "copy" } }],
          },
        ],
      }),
    ).toEqual(["tooltip/not-the-name", "button/accessible-name"]);
    expect(
      rules({
        component: "tooltip",
        props: { content: "Why" },
        children: [{ component: "button", props: { disabled: true }, children: ["Save"] }],
      }),
    ).toEqual(["tooltip/not-on-disabled"]);
    expect(
      rules({
        component: "tooltip",
        props: { content: "Two" },
        children: [
          { component: "button", children: ["A"] },
          { component: "button", children: ["B"] },
        ],
      }),
    ).toEqual(["tooltip/one-trigger"]);
  });
});
