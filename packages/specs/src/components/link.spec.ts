import { defineSpec } from "../types.ts";

export const link = defineSpec({
  specVersion: 1,
  name: "link",
  title: "Link",
  status: "experimental",
  since: "0.2.0",
  category: "navigation",
  summary: "Takes the person to another page or place, inside text or on its own.",
  description:
    "Use a link to navigate; for an action that stays on the page, use a button. The text says where it goes (Billing settings), never Click here. Links inside running text keep their underline, so they do not depend on color alone.",
  references: [
    {
      title: "HTML Standard: the a element",
      url: "https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element",
    },
    {
      title: "WCAG 2.2: 1.4.1 Use of Color",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html",
    },
    {
      title: "WCAG 2.2: 2.4.4 Link Purpose (In Context)",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context.html",
    },
  ],
  implementation: { vanilla: "css", native: ["a"] },
  anatomy: [
    { part: "root", element: "a", role: "link", description: "A native <a href>." },
    {
      part: "external",
      element: "span",
      when: "external",
      description:
        "After the text: the external-link icon and a visually hidden note that it opens in a new tab.",
    },
  ],
  content: { children: ["text", "component:icon"] },
  options: {
    href: {
      type: "url",
      default: null,
      required: true,
      maxLength: 2000,
      reflect: { attribute: "href" },
      description: "Destination: http, https, mailto or a relative URL.",
    },
    underline: {
      type: "enum",
      values: ["always", "hover"],
      default: "always",
      reflect: { attribute: "data-bd-underline" },
      description: "When the underline shows.",
      valueDescriptions: {
        always: "Always: links inside text.",
        hover:
          "Only on hover and focus: links whose place already says they are links, such as navigation and breadcrumbs.",
      },
    },
    external: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        'Opens in a new tab: target="_blank", rel="noopener noreferrer", the external-link icon and a hidden note for screen readers.',
    },
    externalLabel: {
      type: "string",
      default: "(opens in a new tab)",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "The hidden note read after the text of an external link.",
    },
  },
  passthrough: ["id", "title", "hreflang", "aria-label", "aria-describedby", "aria-current"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over it: the underline thickens, or shows with underline hover.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: the focus ring.",
    },
    {
      name: "current",
      expose: { aria: { "aria-current": "page" } },
      description: "The link to the page being shown, as in breadcrumbs: text color, no underline.",
    },
  ],
  events: [{ name: "click", native: true, description: "The native click." }],
  keyboard: [{ keys: ["Enter"], action: "Follows the link.", native: true }],
  aria: {
    role: "link (implicit)",
    name: "From its text, plus the hidden note when external.",
    notes: [
      "Never role=link on a span: use <a href>.",
      "An external link says so in its name, not only with the icon.",
    ],
  },
  tokens: [
    {
      name: "color",
      type: "color",
      fallback: "color.accent.text",
      description: "Text and underline color.",
    },
    {
      name: "underline-offset",
      type: "dimension",
      fallback: "border-width.thick",
      description: "Space between the text and its underline.",
    },
  ],
  motion: {
    transitions: "Underline thickness and color over duration.fast with easing.standard.",
    reducedMotion: "Nothing moves.",
  },
  examples: [
    {
      id: "default",
      title: "Link",
      tree: { component: "link", props: { href: "/settings/billing" }, children: ["Billing"] },
    },
    {
      id: "hover",
      title: "Underline on hover",
      tree: {
        component: "link",
        props: { href: "/docs", underline: "hover" },
        children: ["Documentation"],
      },
    },
    {
      id: "external",
      title: "Opens in a new tab",
      tree: {
        component: "link",
        props: { href: "https://www.w3.org/WAI/ARIA/apg/", external: true },
        children: ["ARIA Authoring Practices"],
      },
    },
    {
      id: "external-translated",
      title: "External, translated note",
      tree: {
        component: "link",
        props: {
          href: "https://developer.mozilla.org/es/",
          external: true,
          externalLabel: "(se abre en una pestaña nueva)",
        },
        children: ["MDN en español"],
      },
    },
    {
      id: "icon",
      title: "With an icon",
      tree: {
        component: "link",
        props: { href: "mailto:help@example.com" },
        children: [{ component: "icon", props: { name: "mail" } }, "Write to support"],
      },
    },
  ],
  lint: [
    {
      id: "link/purpose",
      level: "warning",
      message: "Link text such as Click here or More does not say where it goes.",
    },
    {
      id: "link/underline-in-text",
      level: "warning",
      message: "A link inside running text should keep underline always.",
    },
  ],
});
