import { defineSpec } from "../types.ts";

/** Named switchSpec because switch is a reserved word. */
export const switchSpec = defineSpec({
  specVersion: 1,
  name: "switch",
  title: "Switch",
  status: "experimental",
  since: "0.2.0",
  category: "forms",
  summary: "Turns a setting on or off, and the change applies at once.",
  description:
    "Use a switch for a setting that takes effect as soon as it changes, such as notifications. Inside a form that is sent later, use a checkbox. The label names the setting and never changes with the state. When on, the thumb shows a check, so the state does not rest on color alone. The passthrough attributes (name, value, id…) reach the native input.",
  references: [
    {
      title: "WAI-ARIA APG: Switch pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/switch/",
    },
    {
      title: "WCAG 2.2: 1.4.1 Use of Color",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html",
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
        "Holds the track and the text, so a click anywhere on it toggles the switch. It is the target: at least 24 px tall, 44 px on touch screens.",
    },
    {
      part: "input",
      element: "input",
      role: "switch",
      description:
        'The native <input type="checkbox" role="switch">, drawn as the track with appearance: none. Its ::before is the thumb and its ::after the check inside the thumb when on.',
    },
    {
      part: "label",
      element: "span",
      when: "children",
      description: "The text that names the setting.",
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
    checked: {
      type: "boolean",
      default: false,
      reflect: { attribute: "checked" },
      description:
        "On when the page loads. In React it is the controlled value; defaultChecked starts it uncontrolled.",
    },
    description: {
      type: "string",
      default: null,
      maxLength: 300,
      i18n: true,
      reflect: null,
      description: "Supporting text under the label. Needs an id, which the adapters create.",
    },
    required: {
      type: "boolean",
      default: false,
      reflect: { attribute: "required" },
      description: "The form is not sent until it is on.",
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
        "Track and text size. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
  },
  passthrough: ["id", "name", "value", "form", "aria-label", "aria-describedby", "aria-controls"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over the track or its text.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: shows the focus ring around the track.",
    },
    {
      name: "checked",
      expose: { pseudo: ":checked" },
      description: "On: filled track, thumb at the end with a check.",
    },
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "Not available: faded, and not sent with the form.",
    },
  ],
  events: [
    {
      name: "change",
      native: true,
      description: "The person turned it on or off. Not fired when the value is set by code.",
    },
  ],
  keyboard: [{ keys: ["Space"], action: "Turns it on or off.", native: true }],
  aria: {
    role: "switch",
    name: "From its text; aria-label when it has none.",
    notes: [
      "aria-checked comes from the native checked state: never set it by hand.",
      "The label stays the same when the state changes; do not write On or Off in it.",
    ],
  },
  tokens: [
    {
      name: "border",
      type: "color",
      fallback: "color.border.control",
      description:
        "Outline and thumb of a switch that is off. Inside rows that light up on hover or selection, set it to color.border.control-hover.",
    },
  ],
  motion: {
    transitions:
      "The thumb slides over duration.fast with easing.standard; fill and border colors change with it.",
    reducedMotion: "The thumb jumps to its place; colors still change.",
  },
  examples: [
    {
      id: "default",
      title: "Off",
      tree: { component: "switch", props: { name: "notifications" }, children: ["Notifications"] },
    },
    {
      id: "on",
      title: "On",
      tree: {
        component: "switch",
        props: { name: "updates", checked: true },
        children: ["Automatic updates"],
      },
    },
    {
      id: "description",
      title: "With a description",
      tree: {
        component: "switch",
        props: {
          id: "mobile-sync",
          name: "mobile-sync",
          description: "Uses mobile data when there is no Wi-Fi.",
        },
        children: ["Sync over mobile data"],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: {
        component: "switch",
        props: { checked: true, disabled: true },
        children: ["Location history"],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: { component: "switch", props: { size: "sm" }, children: ["Compact rows"] },
    },
    {
      id: "large",
      title: "Large",
      tree: {
        component: "switch",
        props: { size: "lg", checked: true },
        children: ["Airplane mode"],
      },
    },
  ],
  lint: [
    {
      id: "switch/accessible-name",
      level: "error",
      message: "A switch without text needs aria-label.",
    },
    {
      id: "switch/stable-label",
      level: "warning",
      message: "The label names the setting; do not change it between on and off.",
    },
  ],
});
