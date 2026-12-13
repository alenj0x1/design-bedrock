import { defineSpec } from "../types.ts";

export const divider = defineSpec({
  specVersion: 1,
  name: "divider",
  title: "Divider",
  status: "experimental",
  since: "0.2.0",
  category: "structure",
  summary: "A thin line between groups of content.",
  description:
    "Use a divider to separate groups that a gap alone does not tell apart, such as sections of a card or items of a toolbar. The space around it comes from the stack it sits in.",
  references: [
    {
      title: "HTML Standard: the hr element",
      url: "https://html.spec.whatwg.org/multipage/grouping-content.html#the-hr-element",
    },
  ],
  implementation: { vanilla: "css", native: ["hr"] },
  anatomy: [
    {
      part: "root",
      element: "hr",
      role: "separator",
      description: "A native <hr>: a 1 px line across, or down when vertical.",
    },
  ],
  content: { children: [] },
  options: {
    orientation: {
      type: "enum",
      values: ["horizontal", "vertical"],
      default: "horizontal",
      reflect: { attribute: "aria-orientation" },
      description: "Across a column, or down a row (it then stretches to the row's height).",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "separator (implicit)",
    name: "None.",
    notes: ["aria-orientation=vertical only when vertical; horizontal is the default."],
  },
  tokens: [
    {
      name: "color",
      type: "color",
      fallback: "color.border.default",
      description: "Color of the line.",
    },
    {
      name: "width",
      type: "dimension",
      fallback: "border-width.thin",
      description: "Thickness of the line.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    { id: "horizontal", title: "Across", tree: { component: "divider" } },
    {
      id: "vertical",
      title: "Down, in a row",
      tree: { component: "divider", props: { orientation: "vertical" } },
    },
  ],
  lint: [],
});
