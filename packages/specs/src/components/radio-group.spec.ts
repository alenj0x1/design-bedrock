import { defineSpec } from "../types.ts";

export const radioGroup = defineSpec({
  specVersion: 1,
  name: "radio-group",
  title: "Radio group",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "Picks exactly one of a few choices, all visible at once.",
  description:
    "Use a radio group for two to about seven choices that people should compare. For more, use a select; for several at once, checkboxes. The legend asks the question. The group gives every radio inside the same name, so the browser moves between them with the arrow keys and the form sends the checked value.",
  references: [
    {
      title: "WAI-ARIA APG: Radio Group pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/radio/",
    },
    {
      title: "HTML Standard: the fieldset element",
      url: "https://html.spec.whatwg.org/multipage/form-elements.html#the-fieldset-element",
    },
    {
      title: "WAI: Grouping controls",
      url: "https://www.w3.org/WAI/tutorials/forms/grouping/",
    },
  ],
  implementation: { vanilla: "css", native: ["fieldset", "legend", "input[type=radio]"] },
  anatomy: [
    {
      part: "root",
      element: "fieldset",
      role: "group",
      description:
        "A native <fieldset>: named by its legend, disabled as a whole with the disabled attribute.",
    },
    {
      part: "legend",
      element: "legend",
      description: "The question the choices answer.",
    },
    {
      part: "description",
      element: "p",
      when: "description",
      description: "Supporting text under the legend, linked with aria-describedby.",
    },
    {
      part: "items",
      element: "div",
      description: "Lays the radios out in a column, or in a row that wraps.",
    },
    {
      part: "error",
      element: "p",
      when: "error",
      description: "Says what is wrong and how to fix it, linked with aria-describedby.",
    },
  ],
  content: { children: ["component:radio"] },
  options: {
    legend: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      i18n: true,
      reflect: null,
      description: "The question, such as Delivery.",
    },
    name: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      reflect: null,
      description: "The name of every radio inside: the key the form sends.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 200,
      reflect: null,
      description:
        "The value of the checked radio. In React it is the controlled value; defaultValue starts it uncontrolled.",
    },
    orientation: {
      type: "enum",
      values: ["vertical", "horizontal"],
      default: "vertical",
      reflect: { attribute: "data-bd-orientation" },
      description: "How the radios are laid out. The arrow keys work the same either way.",
      valueDescriptions: {
        vertical: "One under the other: easiest to scan.",
        horizontal: "In a row that wraps: short labels such as sizes.",
      },
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "Supporting text under the legend. Needs an id, which the adapters create.",
    },
    error: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "An error message under the choices. It makes every radio invalid.",
    },
    invalid: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        "The choice is not accepted (aria-invalid on every radio). Prefer error, which also says why.",
    },
    required: {
      type: "boolean",
      default: false,
      reflect: null,
      description: "The form is not sent until one is checked (required on every radio).",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "No choice is available: the whole fieldset is disabled.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Circle and text size. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
  },
  passthrough: ["id", "form", "aria-describedby"],
  states: [
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Every choice is unavailable.",
    },
  ],
  events: [
    {
      name: "change",
      native: true,
      description: "Bubbles from the radio that became checked; its value is the new one.",
    },
  ],
  keyboard: [
    {
      keys: ["Tab"],
      action: "Enters the group at the checked radio, or the first one.",
      native: true,
    },
    {
      keys: ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"],
      action: "Moves to the next or previous choice and checks it.",
      native: true,
    },
  ],
  aria: {
    role: "group (fieldset)",
    name: "From its legend.",
    notes: [
      "Native radios with one name already behave as a radio group: no roving tabindex is needed.",
      "The description and error are linked to the fieldset, and aria-invalid goes on every radio.",
    ],
  },
  tokens: [
    {
      name: "gap",
      type: "dimension",
      fallback: "space.6",
      description: "Space between radios laid out in a row.",
    },
  ],
  motion: { transitions: "None of its own.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "default",
      title: "Default",
      tree: {
        component: "radio-group",
        props: { legend: "Plan", name: "plan", value: "pro" },
        children: [
          { component: "radio", props: { value: "basic" }, children: ["Basic"] },
          { component: "radio", props: { value: "pro" }, children: ["Pro"] },
          { component: "radio", props: { value: "team" }, children: ["Team"] },
        ],
      },
    },
    {
      id: "horizontal",
      title: "In a row",
      tree: {
        component: "radio-group",
        props: { legend: "Size", name: "size", value: "m", orientation: "horizontal" },
        children: [
          { component: "radio", props: { value: "s" }, children: ["Small"] },
          { component: "radio", props: { value: "m" }, children: ["Medium"] },
          { component: "radio", props: { value: "l" }, children: ["Large"] },
        ],
      },
    },
    {
      id: "descriptions",
      title: "With descriptions",
      tree: {
        component: "radio-group",
        props: {
          id: "shipping",
          legend: "Shipping",
          name: "shipping",
          value: "standard",
          description: "Prices include taxes.",
        },
        children: [
          {
            component: "radio",
            props: {
              id: "shipping-standard",
              value: "standard",
              description: "3 to 5 days, free.",
            },
            children: ["Standard"],
          },
          {
            component: "radio",
            props: { id: "shipping-express", value: "express", description: "Next day, 9 €." },
            children: ["Express"],
          },
        ],
      },
    },
    {
      id: "error",
      title: "With an error",
      tree: {
        component: "radio-group",
        props: {
          id: "contact",
          legend: "How should we contact you?",
          name: "contact",
          required: true,
          error: "Choose how we should contact you.",
        },
        children: [
          { component: "radio", props: { value: "email" }, children: ["Email"] },
          { component: "radio", props: { value: "phone" }, children: ["Phone"] },
        ],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "radio-group",
        props: { legend: "Region", name: "region", value: "eu", disabled: true },
        children: [
          { component: "radio", props: { value: "eu" }, children: ["Europe"] },
          { component: "radio", props: { value: "us" }, children: ["United States"] },
        ],
      },
    },
    {
      id: "small",
      title: "Small, one choice unavailable",
      tree: {
        component: "radio-group",
        props: { legend: "Density", name: "density", value: "comfortable", size: "sm" },
        children: [
          { component: "radio", props: { value: "comfortable" }, children: ["Comfortable"] },
          { component: "radio", props: { value: "compact" }, children: ["Compact"] },
          {
            component: "radio",
            props: { value: "dense", disabled: true },
            children: ["Dense"],
          },
        ],
      },
    },
  ],
  lint: [
    {
      id: "radio-group/enough-choices",
      level: "warning",
      message: "A radio group needs at least two radios; for one choice, use a checkbox.",
    },
    {
      id: "radio-group/too-many-choices",
      level: "warning",
      message: "More than seven choices read better in a select.",
    },
    {
      id: "radio-group/value-matches",
      level: "error",
      message: "value must be the value of one of its radios.",
    },
  ],
});
