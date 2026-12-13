import { defineSpec } from "../types.ts";

export const tabPanel = defineSpec({
  specVersion: 1,
  name: "tab-panel",
  title: "Tab panel",
  status: "experimental",
  since: "0.2.0",
  category: "navigation",
  summary: "One view of a tabs component, with the label of its tab.",
  description:
    "Only meaningful inside tabs, which builds the tab from its label and makes it a tabpanel. On its own it renders a plain block with its content.",
  references: [
    { title: "WAI-ARIA APG: Tabs pattern", url: "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" },
  ],
  implementation: { vanilla: "css", native: ["div"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      role: "tabpanel",
      description:
        "The panel: role tabpanel, labelled by its tab and hidden while another is selected, when inside tabs.",
    },
  ],
  content: { children: ["text", "component:*"] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "The text of its tab. Short: one or two words.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 64,
      reflect: { attribute: "value" },
      description:
        "Names the panel for tabs' value and for change events; written as the value of its tab. When not set, its index.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "Its tab cannot be selected and the arrows skip it.",
    },
  },
  passthrough: [],
  states: [
    {
      name: "hidden",
      expose: { attribute: "hidden" },
      description: "Another tab is selected.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Reached with Tab from the list: the focus ring.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "tabpanel, inside tabs",
    name: "From its tab, through aria-labelledby.",
    notes: ["tabindex=0, so the keyboard reaches a panel even when it holds nothing focusable."],
  },
  tokens: [
    {
      name: "gap",
      type: "dimension",
      fallback: "space.4",
      description: "Space between the tab list and the panel.",
    },
  ],
  motion: { transitions: "None: a panel shows at once.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "text",
      title: "Text content",
      tree: { component: "tab-panel", props: { label: "Overview" }, children: ["Overview"] },
    },
    {
      id: "components",
      title: "Components inside",
      tree: {
        component: "tab-panel",
        props: { label: "Members", value: "members" },
        children: [
          {
            component: "stack",
            props: { gap: "2" },
            children: [
              { component: "heading", props: { level: 3, size: "lg" }, children: ["Members"] },
              { component: "text", props: { tone: "secondary" }, children: ["Three people."] },
            ],
          },
        ],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "tab-panel",
        props: { label: "Archive", disabled: true },
        children: ["Archive"],
      },
    },
  ],
  lint: [
    {
      id: "tab-panel/inside-tabs",
      level: "error",
      message: "A tab-panel belongs inside tabs.",
    },
  ],
});
