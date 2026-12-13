import { defineSpec } from "../types.ts";

export const spinner = defineSpec({
  specVersion: 1,
  name: "spinner",
  title: "Spinner",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "Something is loading and there is no way to tell how long it takes.",
  description:
    "Use a spinner for a short wait of unknown length inside a region: a panel loading, a list fetching more. For a wait with a known amount of work use a progress bar; for the shape of content that is coming use skeletons; inside a button use its loading option.",
  references: [
    {
      title: "WAI-ARIA 1.2: status role",
      url: "https://www.w3.org/TR/wai-aria-1.2/#status",
    },
    {
      title: "WCAG 2.2: 2.3.3 Animation from Interactions",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html",
    },
  ],
  implementation: { vanilla: "css", native: ["span"] },
  anatomy: [
    {
      part: "root",
      element: "span",
      role: "status",
      description: "A live region that holds the hidden label; CSS draws the ring.",
    },
    {
      part: "ring",
      element: "::before",
      description: "A turning ring with one open side, in the indicator color.",
    },
    {
      part: "label",
      element: "span",
      description: "The words read by screen readers, visually hidden.",
    },
  ],
  content: { children: [] },
  options: {
    label: {
      type: "string",
      default: "Loading",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "What is loading, for screen readers: Loading, Loading comments.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Diameter, from the control icon size. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "status",
    name: "Not needed: the hidden label is its text.",
    notes: [
      "Live regions announce changes: a spinner inserted together with its label may not be read. Put it in a region that is already there, or announce the wait in words.",
      "Set aria-busy=true on the region being loaded while the spinner shows, and remove the spinner when it ends.",
    ],
  },
  tokens: [
    {
      name: "color",
      type: "color",
      fallback: "color.accent.indicator",
      description: "Color of the ring: 3:1 against the backgrounds controls sit on.",
    },
    {
      name: "thickness",
      type: "dimension",
      fallback: "border-width.thick",
      description: "Width of the ring.",
    },
  ],
  motion: {
    transitions: "The ring turns once every 800 ms, divided by --bd-motion-scale.",
    reducedMotion:
      "It stops turning and pulses its opacity slowly, so the wait still shows without movement.",
  },
  examples: [
    { id: "default", title: "Loading", tree: { component: "spinner" } },
    {
      id: "labelled",
      title: "Says what loads",
      tree: { component: "spinner", props: { label: "Loading comments" } },
    },
    { id: "small", title: "Small", tree: { component: "spinner", props: { size: "sm" } } },
    { id: "large", title: "Large", tree: { component: "spinner", props: { size: "lg" } } },
  ],
  lint: [
    {
      id: "spinner/known-progress",
      level: "warning",
      message: "When the amount of work is known, show a progress bar instead.",
    },
  ],
});
