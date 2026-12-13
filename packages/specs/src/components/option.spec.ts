import { defineSpec } from "../types.ts";

export const option = defineSpec({
  specVersion: 1,
  name: "option",
  title: "Option",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "One choice of a select.",
  description:
    "An option only lives inside a select. The browser draws the open list, so an option holds plain text: its label.",
  references: [
    {
      title: "HTML Standard: the option element",
      url: "https://html.spec.whatwg.org/multipage/form-elements.html#the-option-element",
    },
  ],
  implementation: { vanilla: "css", native: ["option"] },
  anatomy: [
    {
      part: "root",
      element: "option",
      description: "The native <option>, with its label as text.",
    },
  ],
  content: { children: [] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      i18n: true,
      reflect: null,
      description: "The text people see in the list: the text of the option element.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 200,
      reflect: { attribute: "value" },
      description: "What the form sends. When not set, the label is sent.",
    },
    placeholder: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        "Asks for a choice, such as Choose a role: its value is empty, so a required select does not accept it. It goes first.",
    },
    selected: {
      type: "boolean",
      default: false,
      reflect: { attribute: "selected" },
      description:
        "Chosen when the page loads. In React, the select's value or defaultValue takes its place.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "Shown, but it cannot be chosen.",
    },
  },
  passthrough: [],
  states: [
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Cannot be chosen; the browser grays it out.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "option (implicit)",
    name: "From its label.",
    notes: ["The browser gives the list its roles and keyboard."],
  },
  tokens: [],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "default",
      title: "Default",
      tree: { component: "option", props: { value: "MX", label: "Mexico" } },
    },
    {
      id: "placeholder",
      title: "Placeholder",
      tree: { component: "option", props: { label: "Choose a country", placeholder: true } },
    },
    {
      id: "disabled",
      title: "Not available",
      tree: { component: "option", props: { value: "AQ", label: "Antarctica", disabled: true } },
    },
    {
      id: "label-as-value",
      title: "Label sent as the value",
      tree: { component: "option", props: { label: "Other" } },
    },
  ],
  lint: [
    {
      id: "option/in-select",
      level: "error",
      message: "An option must sit inside a select.",
    },
  ],
});
