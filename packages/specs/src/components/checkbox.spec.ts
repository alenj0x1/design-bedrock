import { defineSpec } from "../types.ts";

export const checkbox = defineSpec({
  specVersion: 1,
  name: "checkbox",
  title: "Checkbox",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "Turns one choice on or off inside a form, or picks several items from a list.",
  description:
    "Use a checkbox for a choice that takes effect when the form is sent, and for picking several items. For a setting that applies at once, use a switch; for one choice among a few, a radio group. The label says what is chosen when it is checked. The passthrough attributes (name, value, id…) reach the native input, so forms and FormData work without JavaScript.",
  references: [
    {
      title: "WAI-ARIA APG: Checkbox pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/",
    },
    {
      title: "HTML Standard: the checkbox state of the input element",
      url: "https://html.spec.whatwg.org/multipage/input.html#checkbox-state-(type=checkbox)",
    },
    {
      title: "WCAG 2.2: 1.4.11 Non-text Contrast",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html",
    },
  ],
  implementation: { vanilla: "css", native: ["input[type=checkbox]", "label"] },
  anatomy: [
    {
      part: "root",
      element: "label",
      description:
        "Holds the box and the text, so a click anywhere on it toggles the box. It is the target: at least 24 px tall, 44 px on touch screens.",
    },
    {
      part: "input",
      element: "input",
      description:
        'The native <input type="checkbox">, drawn as the box with appearance: none. Its ::before draws the check mark, or a dash when indeterminate.',
    },
    {
      part: "label",
      element: "span",
      when: "children",
      description: "The text that names the checkbox.",
    },
    {
      part: "description",
      element: "span",
      when: "description",
      description:
        "Supporting text under the label, linked with aria-describedby. With it, the input is named by the label part alone (aria-labelledby).",
    },
    {
      part: "error",
      element: "span",
      when: "error",
      description: "Says what is wrong and how to fix it, linked with aria-describedby.",
    },
  ],
  content: { children: ["text"] },
  options: {
    checked: {
      type: "boolean",
      default: false,
      reflect: { attribute: "checked" },
      description:
        "Checked when the page loads. In React it is the controlled value; defaultChecked starts it uncontrolled.",
    },
    indeterminate: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-indeterminate" },
      description:
        "Some, but not all, of the items it controls are checked: shows a dash. HTML has no attribute for it, so the adapters set the DOM property (vanilla from data-bd-indeterminate, when start() runs). Clicking it clears it.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "Supporting text under the label. Needs an id, which the adapters create.",
    },
    error: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "An error message under the label. It makes the checkbox invalid.",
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
      description: "The form is not sent until it is checked.",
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
        "Box and text size. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
  },
  passthrough: ["id", "name", "value", "form", "aria-label", "aria-describedby", "aria-controls"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over the box or its text.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: shows the focus ring around the box.",
    },
    { name: "checked", expose: { pseudo: ":checked" }, description: "Checked: filled box." },
    {
      name: "indeterminate",
      expose: { pseudo: ":indeterminate", data: "data-bd-indeterminate" },
      description: "Mixed: filled box with a dash.",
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
      description: "The person checked or unchecked it. Not fired when the value is set by code.",
    },
  ],
  keyboard: [{ keys: ["Space"], action: "Checks or unchecks it.", native: true }],
  aria: {
    role: "checkbox (implicit)",
    name: "From its text; aria-label when it has none.",
    notes: [
      "aria-checked comes from the native state, mixed included: never set it by hand.",
      "A checkbox that checks a list (select all) points at it with aria-controls.",
    ],
  },
  tokens: [
    {
      name: "size",
      type: "dimension",
      fallback: "control.icon-size",
      description: "Width and height of the box.",
    },
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.sm",
      description: "Corner radius of the box.",
    },
    {
      name: "border",
      type: "color",
      fallback: "color.border.control",
      description:
        "Outline of an unchecked box. Inside rows that light up on hover or selection, set it to color.border.control-hover.",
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
      tree: { component: "checkbox", props: { name: "terms" }, children: ["I accept the terms"] },
    },
    {
      id: "checked",
      title: "Checked",
      tree: {
        component: "checkbox",
        props: { name: "digest", value: "weekly", checked: true },
        children: ["Send me the weekly summary"],
      },
    },
    {
      id: "description",
      title: "With a description",
      tree: {
        component: "checkbox",
        props: { id: "remember", name: "remember", description: "Only on this device." },
        children: ["Remember me"],
      },
    },
    {
      id: "indeterminate",
      title: "Some items checked",
      tree: {
        component: "checkbox",
        props: { indeterminate: true, "aria-controls": "files" },
        children: ["Select all"],
      },
    },
    {
      id: "error",
      title: "With an error",
      tree: {
        component: "checkbox",
        props: {
          id: "consent",
          name: "consent",
          required: true,
          error: "Accept the terms to continue.",
        },
        children: ["I accept the terms"],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "checkbox",
        props: { checked: true, disabled: true },
        children: ["Synced with the server"],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: { component: "checkbox", props: { size: "sm" }, children: ["Show archived"] },
    },
  ],
  lint: [
    {
      id: "checkbox/accessible-name",
      level: "error",
      message: "A checkbox without text needs aria-label.",
    },
    {
      id: "checkbox/setting-applies-at-once",
      level: "warning",
      message: "A setting that applies at once, outside a form, reads better as a switch.",
    },
  ],
});
