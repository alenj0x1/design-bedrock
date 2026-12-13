import { defineSpec } from "../types.ts";

export const select = defineSpec({
  specVersion: 1,
  name: "select",
  title: "Select",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "Picks one value from a list that opens on demand.",
  description:
    "A native <select> in the box of a text field, with its label above. Use it for more than about seven choices, or where space is short; for fewer, a radio group shows them all. The list itself is the platform's, so it works with every keyboard, screen reader and phone. The passthrough attributes (name, id, autocomplete…) reach the native select.",
  references: [
    {
      title: "HTML Standard: the select element",
      url: "https://html.spec.whatwg.org/multipage/form-elements.html#the-select-element",
    },
    {
      title: "WAI: Labeling controls",
      url: "https://www.w3.org/WAI/tutorials/forms/labels/",
    },
    {
      title: "WCAG 2.2: 3.3.1 Error Identification",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html",
    },
  ],
  implementation: { vanilla: "css", native: ["select", "option", "label"] },
  anatomy: [
    {
      part: "root",
      element: "div",
      description: "Stacks the label, the box, the description and the error.",
    },
    {
      part: "label",
      element: "label",
      description: "Names the select, linked with for and id.",
    },
    {
      part: "box",
      element: "div",
      description:
        "Draws the field: border, fill, corners and focus ring, at the height of a button. On touch screens the select inside reaches 44 px without changing what is drawn.",
    },
    {
      part: "input",
      element: "select",
      description: "The native <select>, transparent inside the box, with appearance: none.",
    },
    {
      part: "chevron",
      element: "svg",
      description: "The chevron-down icon at the end of the box; decorative.",
    },
    {
      part: "description",
      element: "p",
      when: "description",
      description: "Supporting text under the box, linked with aria-describedby.",
    },
    {
      part: "error",
      element: "p",
      when: "error",
      description: "Says what is wrong and how to fix it, linked with aria-describedby.",
    },
  ],
  content: { children: ["component:option"] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 200,
      i18n: true,
      reflect: null,
      description: "The visible name of the select. Needs an id, which the adapters create.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "Supporting text under the box.",
    },
    error: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "An error message under the box. It makes the select invalid.",
    },
    invalid: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-invalid" },
      description: "The value is not accepted (aria-invalid). Prefer error, which also says why.",
    },
    required: {
      type: "boolean",
      default: false,
      reflect: { attribute: "required" },
      description:
        "The form is not sent while a placeholder option (empty value) is the chosen one.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "disabled" },
      description: "Not available: it leaves the tab order and is not sent with the form.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Height, text size and padding, the same as a button. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
    fullWidth: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-full-width" },
      description: "Fills the width of its container, as in forms on phones.",
    },
  },
  passthrough: ["id", "name", "form", "autocomplete", "aria-describedby"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over the box: stronger border.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused: shows the focus ring around the box.",
    },
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Not available: faded, and not sent with the form.",
    },
    {
      name: "invalid",
      expose: { aria: { "aria-invalid": "true" }, pseudo: ":user-invalid" },
      description:
        "Not accepted: danger border. aria-invalid when set, :user-invalid after the person tried to send a required one.",
    },
  ],
  events: [
    {
      name: "change",
      native: true,
      description: "The person chose another option. Not fired when the value is set by code.",
    },
  ],
  keyboard: [
    {
      keys: ["Space", "Enter", "Alt+ArrowDown"],
      action: "Opens the list (it depends on the platform).",
      native: true,
    },
    {
      keys: ["ArrowDown", "ArrowUp"],
      action: "Chooses the next or previous option.",
      native: true,
    },
    {
      keys: ["A-Z"],
      action: "Jumps to the option that starts with the letters typed.",
      native: true,
    },
  ],
  aria: {
    role: "combobox (implicit, for a select without multiple)",
    name: "From its label.",
    notes: [
      "The description and error are linked with aria-describedby; the error also sets aria-invalid.",
      "One select holds one value: multiple is not part of this component.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "control.radius",
      description: "Corner radius of the box.",
    },
    {
      name: "border-width",
      type: "dimension",
      fallback: "control.border-width",
      description: "Never 0: in forced colors the border is what outlines the box.",
    },
    {
      name: "bg",
      type: "color",
      fallback: "color.bg.field",
      description: "Fill of the box.",
    },
  ],
  motion: {
    transitions: "Border color over duration.fast with easing.standard.",
    reducedMotion: "Nothing moves; colors still change.",
  },
  examples: [
    {
      id: "default",
      title: "Default",
      tree: {
        component: "select",
        props: { id: "country", label: "Country", name: "country" },
        children: [
          { component: "option", props: { value: "AR", label: "Argentina" } },
          { component: "option", props: { value: "CL", label: "Chile" } },
          { component: "option", props: { value: "MX", label: "Mexico", selected: true } },
          { component: "option", props: { value: "ES", label: "Spain" } },
        ],
      },
    },
    {
      id: "description",
      title: "With a description",
      tree: {
        component: "select",
        props: {
          id: "timezone",
          label: "Time zone",
          name: "timezone",
          description: "Reminders are sent in this time zone.",
        },
        children: [
          { component: "option", props: { value: "America/Bogota", label: "Bogotá (UTC−5)" } },
          {
            component: "option",
            props: { value: "America/Mexico_City", label: "Mexico City (UTC−6)" },
          },
          { component: "option", props: { value: "Europe/Madrid", label: "Madrid (UTC+1)" } },
        ],
      },
    },
    {
      id: "error",
      title: "Required, with an error",
      tree: {
        component: "select",
        props: {
          id: "role",
          label: "Role",
          name: "role",
          required: true,
          error: "Choose a role to continue.",
        },
        children: [
          { component: "option", props: { label: "Choose a role", placeholder: true } },
          { component: "option", props: { value: "viewer", label: "Viewer" } },
          { component: "option", props: { value: "editor", label: "Editor" } },
          { component: "option", props: { value: "admin", label: "Admin", disabled: true } },
        ],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "select",
        props: { id: "plan", label: "Plan", disabled: true },
        children: [{ component: "option", props: { value: "team", label: "Team" } }],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: {
        component: "select",
        props: { id: "sort", label: "Sort by", size: "sm" },
        children: [
          { component: "option", props: { value: "recent", label: "Most recent" } },
          { component: "option", props: { value: "name", label: "Name" } },
        ],
      },
    },
    {
      id: "full-width",
      title: "Full width",
      tree: {
        component: "select",
        props: { id: "language", label: "Language", name: "language", fullWidth: true },
        children: [
          { component: "option", props: { value: "en", label: "English" } },
          { component: "option", props: { value: "es", label: "Español" } },
        ],
      },
    },
  ],
  lint: [
    {
      id: "select/one-selected",
      level: "error",
      message: "At most one option is selected.",
    },
    {
      id: "select/placeholder-first",
      level: "warning",
      message: "A placeholder option goes first, and only in a required select.",
    },
    {
      id: "select/few-options",
      level: "warning",
      message: "Up to about seven short options read better as a radio group.",
    },
  ],
});
