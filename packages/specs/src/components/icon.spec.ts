import { defineSpec } from "../types.ts";

/** The built-in icons: thin line drawings on a 24 px grid, drawn in the current text color. */
export const ICON_NAMES = [
  "alert-circle",
  "alert-triangle",
  "arrow-left",
  "arrow-right",
  "check",
  "check-circle",
  "chevron-down",
  "chevron-left",
  "chevron-right",
  "chevron-up",
  "copy",
  "dots",
  "edit",
  "external-link",
  "eye",
  "eye-off",
  "info",
  "mail",
  "menu",
  "minus",
  "plus",
  "search",
  "trash",
  "user",
  "x",
] as const;

export const icon = defineSpec({
  specVersion: 1,
  name: "icon",
  title: "Icon",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "A small line drawing that supports a label; decorative unless it has its own label.",
  description:
    "Icons sit next to text inside buttons, fields and messages, in the current text color. An icon alone carries no meaning for screen readers: give it a label only when nothing else names it.",
  references: [
    {
      title: "WAI: Images tutorial, decorative images",
      url: "https://www.w3.org/WAI/tutorials/images/decorative/",
    },
  ],
  implementation: { vanilla: "css", native: ["svg"] },
  anatomy: [
    {
      part: "root",
      element: "svg",
      description: "An inline SVG with a 24 by 24 view box, stroked with currentColor.",
    },
  ],
  content: { children: [] },
  options: {
    name: {
      type: "enum",
      values: ICON_NAMES,
      default: null,
      required: true,
      reflect: null,
      description: "Which drawing.",
    },
    label: {
      type: "string",
      default: null,
      maxLength: 120,
      i18n: true,
      reflect: { attribute: "aria-label" },
      description:
        "Makes the icon an image with this name. Leave it out when text next to it says the same.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "flip",
      expose: { data: "data-bd-flip" },
      description:
        "Set on arrows and chevrons, which point the other way in right-to-left text. Not an option: the icon's name decides it.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "none (aria-hidden), or img when it has a label",
    name: "From label, when set.",
    notes: ["Decorative icons are aria-hidden and never focusable."],
  },
  tokens: [
    {
      name: "size",
      type: "dimension",
      fallback: "control.icon-size",
      description: "Width and height. Buttons and fields set it from their size.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "decorative",
      title: "Decorative",
      tree: { component: "icon", props: { name: "search" } },
    },
    {
      id: "labelled",
      title: "With its own label",
      tree: { component: "icon", props: { name: "alert-triangle", label: "Warning" } },
    },
  ],
  lint: [],
});
