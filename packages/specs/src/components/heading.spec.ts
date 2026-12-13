import { defineSpec } from "../types.ts";

export const heading = defineSpec({
  specVersion: 1,
  name: "heading",
  title: "Heading",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "The title of a page or a section, h1 to h6.",
  description:
    "Pick level for the outline of the page (one h1, then no skipped levels) and size for the look, so a section title can be small without breaking the outline.",
  references: [
    {
      title: "WAI: Page structure, headings",
      url: "https://www.w3.org/WAI/tutorials/page-structure/headings/",
    },
    {
      title: "WCAG 2.2: 1.3.1 Info and Relationships",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html",
    },
  ],
  implementation: { vanilla: "css", native: ["h1", "h2", "h3", "h4", "h5", "h6"] },
  anatomy: [
    {
      part: "root",
      element: ["h1", "h2", "h3", "h4", "h5", "h6"],
      description: "A native heading element.",
    },
  ],
  content: { children: ["text", "component:link", "component:icon"] },
  options: {
    level: {
      type: "number",
      default: 2,
      min: 1,
      max: 6,
      step: 1,
      reflect: { element: true },
      description: "The heading level: h1 to h6.",
    },
    size: {
      type: "enum",
      values: ["lg", "xl", "2xl", "3xl", "4xl", "5xl"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Text size from font.size. When not set it follows the level: h1 3xl, h2 2xl, h3 xl, h4 to h6 lg.",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "heading (implicit), with its level",
    name: "From its text.",
    notes: ["Never a bold paragraph instead of a heading: screen readers jump by headings."],
  },
  tokens: [
    {
      name: "color",
      type: "color",
      fallback: "color.text.default",
      description: "Text color.",
    },
    {
      name: "font-weight",
      type: "fontWeight",
      fallback: "font.weight.semibold",
      description: "Weight of every heading.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "page",
      title: "Page title",
      tree: { component: "heading", props: { level: 1 }, children: ["Projects"] },
    },
    {
      id: "section",
      title: "Section",
      tree: { component: "heading", children: ["Recent activity"] },
    },
    {
      id: "small",
      title: "Small, keeping its level",
      tree: { component: "heading", props: { level: 2, size: "lg" }, children: ["Members"] },
    },
    {
      id: "display",
      title: "Display size",
      tree: { component: "heading", props: { level: 1, size: "5xl" }, children: ["Ship calmly"] },
    },
    {
      id: "icon",
      title: "With an icon",
      tree: {
        component: "heading",
        props: { level: 3 },
        children: [{ component: "icon", props: { name: "check-circle" } }, "All checks passed"],
      },
    },
  ],
  lint: [
    { id: "heading/one-h1", level: "warning", message: "More than one h1 on a page." },
    {
      id: "heading/skipped-level",
      level: "warning",
      message: "A heading skips a level, such as an h4 after an h2.",
    },
  ],
});
