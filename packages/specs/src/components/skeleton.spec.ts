import { defineSpec } from "../types.ts";

export const skeleton = defineSpec({
  specVersion: 1,
  name: "skeleton",
  title: "Skeleton",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "The shape of content that is still loading: lines of text, a photo, an avatar.",
  description:
    "Use skeletons where content is about to appear, in its shape and size, so the page does not jump when it arrives. They are only visual: mark the region that is loading with aria-busy=true and say what is loading in words (a spinner label, a status alert). Replace them as soon as the content is there.",
  references: [
    {
      title: "WAI-ARIA 1.2: aria-busy",
      url: "https://www.w3.org/TR/wai-aria-1.2/#aria-busy",
    },
    {
      title: "WCAG 2.2: 2.3.3 Animation from Interactions",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html",
    },
  ],
  implementation: { vanilla: "css", native: ["div"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      description:
        "Hidden from screen readers. The shape itself for circle and block; for text, it holds the lines.",
    },
    {
      part: "line",
      element: "span",
      when: 'shape is "text"',
      description: "One line of text, one line-height tall; the last of several is shorter.",
    },
  ],
  content: { children: [] },
  options: {
    shape: {
      type: "enum",
      values: ["text", "circle", "block"],
      default: "text",
      reflect: { attribute: "data-bd-shape" },
      description: "What is coming.",
      valueDescriptions: {
        text: "Lines of text, as wide as their container.",
        circle: "An avatar or an icon, the size of an avatar of the same step.",
        block: "A photo, a chart or a card: as wide as its container, 16:9.",
      },
    },
    lines: {
      type: "number",
      default: 1,
      min: 1,
      max: 12,
      step: 1,
      requires: { shape: "text" },
      reflect: null,
      description: "How many lines of text.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      requires: { shape: "circle" },
      reflect: { attribute: "data-bd-size" },
      description: "Diameter of a circle, the same as an avatar of this size.",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (aria-hidden)",
    name: "None: it is hidden from screen readers.",
    notes: [
      "Put aria-busy=true on the region being loaded, and remove it with the skeletons.",
      "Say what is loading in words somewhere screen readers reach.",
    ],
  },
  tokens: [
    {
      name: "bg",
      type: "color",
      fallback: "color.bg.subtle",
      description: "Fill of the shapes.",
    },
    {
      name: "shine",
      type: "color",
      fallback: "color.bg.subtle-active",
      description: "The band of light that sweeps across them.",
    },
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.sm",
      description: "Corner radius of lines and blocks.",
    },
  ],
  motion: {
    transitions: "A band of light sweeps across every 1.6 s, divided by --bd-motion-scale.",
    reducedMotion: 'The band is gone and the shapes stay still, also inside data-bd-motion="none".',
  },
  examples: [
    { id: "line", title: "One line", tree: { component: "skeleton" } },
    {
      id: "paragraph",
      title: "A paragraph",
      tree: { component: "skeleton", props: { lines: 3 } },
    },
    {
      id: "circle",
      title: "An avatar",
      tree: { component: "skeleton", props: { shape: "circle" } },
    },
    {
      id: "circle-large",
      title: "A large avatar",
      tree: { component: "skeleton", props: { shape: "circle", size: "lg" } },
    },
    {
      id: "block",
      title: "A photo",
      tree: { component: "skeleton", props: { shape: "block" } },
    },
  ],
  lint: [
    {
      id: "skeleton/busy-region",
      level: "warning",
      message: "Mark the region that is loading with aria-busy=true while skeletons show.",
    },
  ],
});
