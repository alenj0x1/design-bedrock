import { defineSpec } from "../types.ts";

export const radio = defineSpec({
  specVersion: 1,
  name: "radio",
  title: "Radio",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "One choice of a radio group.",
  description:
    "A radio only lives inside a radio group, which gives it its name, whether it is checked, required and invalid. Its value is what the form sends when it is the chosen one.",
  references: [
    {
      title: "WAI-ARIA APG: Radio Group pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/radio/",
    },
    {
      title: "HTML Standard: the radio button state of the input element",
      url: "https://html.spec.whatwg.org/multipage/input.html#radio-button-state-(type=radio)",
    },
  ],
  implementation: { vanilla: "css", native: ["input[type=radio]", "label"] },
  anatomy: [
    {
      part: "root",
      element: "label",
      description:
        "Holds the circle and the text, so a click anywhere on it chooses it. It is the target: at least 24 px tall, 44 px on touch screens.",
    },
    {
      part: "input",
      element: "input",
      description:
        'The native <input type="radio">, drawn as the circle with appearance: none. Its ::before draws the dot.',
    },
    {
      part: "label",
      element: "span",
      when: "children",
      description: "The text that names the choice.",
    },
    {
      part: "description",
      element: "span",
      when: "description",
      description:
        "Supporting text under the label, linked with aria-describedby. With it, the input is named by the label part alone (aria-labelledby).",
    },
  ],
  content: { children: ["text"] },
  options: {
    value: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      reflect: { attribute: "value" },
      description: "What the form sends when this choice is checked.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "Supporting text under the label. Needs an id, which the adapters create.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "This choice is not available; the others still are.",
    },
  },
  passthrough: ["id", "aria-label", "aria-describedby"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over the circle or its text.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: shows the focus ring around the circle.",
    },
    { name: "checked", expose: { pseudo: ":checked" }, description: "Chosen: filled with a dot." },
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Not available: faded and skipped by the arrow keys.",
    },
    {
      name: "invalid",
      expose: { aria: { "aria-invalid": "true" }, pseudo: ":user-invalid" },
      description: "The group is not accepted: danger border.",
    },
  ],
  events: [
    {
      name: "change",
      native: true,
      description: "Fired on the radio that became checked.",
    },
  ],
  keyboard: [
    {
      keys: ["ArrowDown", "ArrowRight"],
      action: "Checks the next choice of the group.",
      native: true,
    },
    {
      keys: ["ArrowUp", "ArrowLeft"],
      action: "Checks the previous choice of the group.",
      native: true,
    },
    { keys: ["Space"], action: "Checks the focused choice.", native: true },
  ],
  aria: {
    role: "radio (implicit)",
    name: "From its text; aria-label when it has none.",
    notes: ["Tab enters the group at the checked choice; the arrow keys move between choices."],
  },
  tokens: [
    {
      name: "size",
      type: "dimension",
      fallback: "control.icon-size",
      description: "Width and height of the circle.",
    },
    {
      name: "border",
      type: "color",
      fallback: "color.border.control",
      description:
        "Outline of a circle that is not checked. Inside rows that light up on hover or selection, set it to color.border.control-hover.",
    },
  ],
  motion: {
    transitions: "Fill and border colors over duration.fast with easing.standard.",
    reducedMotion: "Nothing moves; colors still change.",
  },
  examples: [
    {
      id: "default",
      title: "Default",
      tree: { component: "radio", props: { value: "email" }, children: ["Email"] },
    },
    {
      id: "description",
      title: "With a description",
      tree: {
        component: "radio",
        props: { id: "contact-sms", value: "sms", description: "Standard rates apply." },
        children: ["Text message"],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "radio",
        props: { value: "phone", disabled: true },
        children: ["Phone call"],
      },
    },
    {
      id: "no-text",
      title: "Named by aria-label",
      tree: { component: "radio", props: { value: "left", "aria-label": "Align left" } },
    },
  ],
  lint: [
    {
      id: "radio/in-group",
      level: "error",
      message: "A radio must sit inside a radio-group, which gives it its name.",
    },
    {
      id: "radio/accessible-name",
      level: "error",
      message: "A radio without text needs aria-label.",
    },
  ],
});
