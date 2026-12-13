import { ICON_NAMES } from "./icon.spec.ts";

/** Where a panel sits next to its trigger: a side, then an optional alignment along it. */
export const PLACEMENTS = [
  "top",
  "top-start",
  "top-end",
  "bottom",
  "bottom-start",
  "bottom-end",
  "start",
  "start-start",
  "start-end",
  "end",
  "end-start",
  "end-end",
] as const;

export const PLACEMENT_DESCRIPTIONS = {
  top: "Above, centered.",
  "top-start": "Above, aligned with the trigger's start edge.",
  "top-end": "Above, aligned with the trigger's end edge.",
  bottom: "Below, centered.",
  "bottom-start": "Below, aligned with the trigger's start edge.",
  "bottom-end": "Below, aligned with the trigger's end edge.",
  start: "Before the trigger in the reading direction, centered.",
  "start-start": "Before the trigger, aligned with its top edge.",
  "start-end": "Before the trigger, aligned with its bottom edge.",
  end: "After the trigger in the reading direction, centered.",
  "end-start": "After the trigger, aligned with its top edge.",
  "end-end": "After the trigger, aligned with its bottom edge.",
} as const;

/** The options of the button that opens a menu or a popover: it is a .bd-button. */
export const TRIGGER_OPTIONS = {
  label: {
    type: "string",
    default: null,
    required: true,
    maxLength: 80,
    i18n: true,
    reflect: { element: true },
    description: "Text of the trigger button, or its aria-label when iconOnly is set.",
  },
  icon: {
    type: "enum",
    values: ICON_NAMES,
    default: null,
    reflect: { element: true },
    description: "An icon before the label in the trigger.",
  },
  iconOnly: {
    type: "boolean",
    default: false,
    reflect: { attribute: "aria-label" },
    description: "The trigger shows only its icon; the label becomes its aria-label.",
  },
  variant: {
    type: "enum",
    values: ["solid", "soft", "outline", "ghost"],
    default: "outline",
    reflect: { attribute: "data-bd-variant", component: "button" },
    description: "Visual weight of the trigger button, as in Button.",
  },
  size: {
    type: "enum",
    values: ["sm", "md", "lg"],
    default: null,
    reflect: { attribute: "data-bd-size" },
    description:
      "Size of the trigger and of the rows inside, as a data-bd-size scope. When not set it follows the nearest scope.",
  },
} as const;
