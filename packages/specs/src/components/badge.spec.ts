import { defineSpec } from "../types.ts";

export const badge = defineSpec({
  specVersion: 1,
  name: "badge",
  title: "Badge",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "A short status label next to what it describes: Draft, Paid, 3 new.",
  description:
    'Use a badge to state the status or a count of something nearby, in one or two words. It is not interactive: for an action use a button, for a filter a toggle button. The tone carries meaning, so the words must say it too ("Failed", not only red).',
  references: [
    {
      title: "WCAG 2.2: 1.4.1 Use of Color",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html",
    },
    {
      title: "WCAG 2.2: 1.4.3 Contrast (Minimum)",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",
    },
  ],
  implementation: { vanilla: "css", native: ["span"] },
  anatomy: [
    {
      part: "root",
      element: "span",
      description: "An inline pill with the text, and an optional icon before it.",
    },
  ],
  content: { children: ["text", "component:icon"] },
  options: {
    tone: {
      type: "enum",
      values: ["neutral", "accent", "danger", "warning", "success"],
      default: "neutral",
      reflect: { attribute: "data-bd-tone" },
      description: "Color role of the status.",
      valueDescriptions: {
        neutral: "Grays: a status with no meaning of its own, such as Draft.",
        accent: "The theme's accent: new or highlighted.",
        danger: "Errors and failures.",
        warning: "Needs attention soon.",
        success: "Done, paid, passing.",
      },
    },
    variant: {
      type: "enum",
      values: ["soft", "solid", "outline"],
      default: "soft",
      reflect: { attribute: "data-bd-variant" },
      description: "Visual weight.",
      valueDescriptions: {
        soft: "A light fill with the role's text color: most badges.",
        solid: "Filled with the role's color: one status that must stand out.",
        outline: "A thin border in the role's color, on the page background.",
      },
    },
    size: {
      type: "enum",
      values: ["sm", "md"],
      default: "md",
      reflect: { attribute: "data-bd-size" },
      description: "Height and padding. The text stays at font.size.xs.",
    },
  },
  passthrough: ["id", "title"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (generic text)",
    name: "Not needed: its text is read in place.",
    notes: [
      'Write words with a number ("3 new"): a bare number needs its meaning in the text around it, since a generic element cannot take aria-label.',
      "A badge that changes while the page is open is not announced: say the change with a status alert.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.full",
      description: "Corner radius: a pill by default.",
    },
    {
      name: "font-weight",
      type: "fontWeight",
      fallback: "font.weight.medium",
      description: "Weight of the text.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    { id: "default", title: "Neutral", tree: { component: "badge", children: ["Draft"] } },
    {
      id: "success",
      title: "Success",
      tree: { component: "badge", props: { tone: "success" }, children: ["Paid"] },
    },
    {
      id: "warning",
      title: "Warning",
      tree: { component: "badge", props: { tone: "warning" }, children: ["Expires soon"] },
    },
    {
      id: "danger-solid",
      title: "Solid danger",
      tree: {
        component: "badge",
        props: { tone: "danger", variant: "solid" },
        children: ["Failed"],
      },
    },
    {
      id: "accent-outline",
      title: "Outline accent",
      tree: {
        component: "badge",
        props: { tone: "accent", variant: "outline" },
        children: ["New"],
      },
    },
    {
      id: "with-icon",
      title: "With an icon",
      tree: {
        component: "badge",
        props: { tone: "success" },
        children: [{ component: "icon", props: { name: "check" } }, "Verified"],
      },
    },
    {
      id: "count",
      title: "A count",
      tree: {
        component: "badge",
        props: { tone: "accent", variant: "solid", size: "sm" },
        children: ["3 new"],
      },
    },
  ],
  lint: [
    {
      id: "badge/not-only-color",
      level: "warning",
      message: "The text of a toned badge must say its meaning; color alone is not enough.",
    },
    {
      id: "badge/short",
      level: "warning",
      message: "A badge holds one or two words; longer text belongs in an alert.",
    },
  ],
});
