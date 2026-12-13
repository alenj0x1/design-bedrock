import { defineSpec } from "../types.ts";

export const progress = defineSpec({
  specVersion: 1,
  name: "progress",
  title: "Progress",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "How far a task has gone: an upload, an import, steps of a setup.",
  description:
    "Use a progress bar when the amount of work is known, with a label that says what is running and the value in text. Leave the value out while the total is still unknown: the bar shows a moving stripe until a value comes. For a short wait with no measure at all use a spinner.",
  references: [
    {
      title: "HTML Standard: the progress element",
      url: "https://html.spec.whatwg.org/multipage/form-elements.html#the-progress-element",
    },
    {
      title: "WCAG 2.2: 1.4.11 Non-text Contrast",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html",
    },
  ],
  implementation: { vanilla: "css", native: ["progress", "label"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      description: "Holds the label row and the bar.",
    },
    {
      part: "header",
      element: "div",
      description: "The label on the start side, the value text on the end side.",
    },
    {
      part: "label",
      element: "label",
      description: "Names the bar through for, so it is its accessible name.",
    },
    {
      part: "value",
      element: "span",
      when: "value",
      description: "The value in words: a percentage, or valueText.",
    },
    {
      part: "bar",
      element: "progress",
      role: "progressbar",
      description:
        "A native <progress>. The fill reaches 3:1 against the bg.subtle track (accent.indicator, success.solid, danger.solid).",
    },
  ],
  content: { children: [] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 120,
      i18n: true,
      reflect: null,
      description: "What is running: Uploading photos, Importing contacts.",
    },
    value: {
      type: "number",
      default: null,
      min: 0,
      reflect: { attribute: "value" },
      description:
        "Work done, from 0 to max. null: indeterminate, the total is not known yet. Values above max are shown as max.",
    },
    max: {
      type: "number",
      default: 100,
      min: 0.001,
      reflect: { attribute: "max" },
      description: "Total amount of work. Must be above 0.",
    },
    valueText: {
      type: "string",
      default: null,
      maxLength: 80,
      i18n: true,
      reflect: { attribute: "aria-valuetext" },
      description:
        "The value in words, shown and read instead of the percentage: 3 of 12 files, 2 minutes left.",
    },
    showValue: {
      type: "boolean",
      default: true,
      reflect: null,
      description: "Shows the value text next to the label. It is still read when hidden.",
    },
    locale: {
      type: "string",
      default: null,
      maxLength: 35,
      reflect: null,
      description:
        "BCP 47 language tag for the percentage (40 %, 40%). null: the runtime's default language.",
    },
    tone: {
      type: "enum",
      values: ["accent", "success", "danger"],
      default: "accent",
      reflect: { attribute: "data-bd-tone" },
      description: "Color of the fill.",
      valueDescriptions: {
        accent: "Work in progress.",
        success: "The task finished well.",
        danger: "The task failed or is over a limit.",
      },
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "indeterminate",
      expose: { pseudo: ":indeterminate" },
      description: "No value: a stripe moves along the track, still with reduced motion.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "progressbar (implicit on <progress>)",
    name: "From the label, through for and the bar's id.",
    notes: [
      "The bar's value is read by screen readers; aria-valuetext replaces it when valueText is set.",
      "Changes of value are not announced. Announce the end of the task in words, with a status alert.",
      "The bar's id is the root id plus -bar; without an id one is made.",
    ],
  },
  tokens: [
    {
      name: "thickness",
      type: "dimension",
      fallback: "space.2",
      description: "Height of the track.",
    },
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.full",
      description: "Corner radius of the track and the fill.",
    },
    {
      name: "track",
      type: "color",
      fallback: "color.bg.subtle",
      description: "Color of the empty track. The fill must reach 3:1 against it.",
    },
  ],
  motion: {
    transitions: "The fill grows over duration.normal with easing.standard.",
    reducedMotion:
      "The fill changes at once. Indeterminate bars stop moving and show a still striped track.",
  },
  examples: [
    {
      id: "default",
      title: "Uploading",
      tree: {
        component: "progress",
        props: { id: "upload", label: "Uploading photos", value: 40, locale: "en" },
      },
    },
    {
      id: "value-text",
      title: "Value in words",
      tree: {
        component: "progress",
        props: {
          id: "import",
          label: "Importing contacts",
          value: 3,
          max: 12,
          valueText: "3 of 12 files",
        },
      },
    },
    {
      id: "indeterminate",
      title: "Indeterminate",
      tree: { component: "progress", props: { id: "prepare", label: "Preparing the export" } },
    },
    {
      id: "success",
      title: "Done",
      tree: {
        component: "progress",
        props: { id: "backup", label: "Backup", value: 100, tone: "success", locale: "en" },
      },
    },
    {
      id: "danger",
      title: "Over a limit",
      tree: {
        component: "progress",
        props: {
          id: "storage",
          label: "Storage",
          value: 96,
          tone: "danger",
          valueText: "9.6 of 10 GB",
        },
      },
    },
    {
      id: "no-value-text",
      title: "Without value text",
      tree: {
        component: "progress",
        props: { id: "sync", label: "Syncing", value: 70, showValue: false },
      },
    },
  ],
  lint: [
    {
      id: "progress/label",
      level: "error",
      message: "A progress bar needs a label that says what is running.",
    },
  ],
});
