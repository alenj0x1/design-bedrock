import { defineSpec } from "../types.ts";
import { PLACEMENT_DESCRIPTIONS, PLACEMENTS, TRIGGER_OPTIONS } from "./anchored.ts";

export const popover = defineSpec({
  specVersion: 1,
  name: "popover",
  title: "Popover",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  summary:
    "A small panel next to its button, for details or a few controls; the page stays usable.",
  description:
    "Use a popover for extra information or quick settings tied to one button: filters, a color, details of a chart. It is not modal: a click outside or Escape closes it, and Tab moves on to the page. For a list of actions use a menu; for a task that needs the person's full attention use a dialog; for a short label on hover use a tooltip.",
  references: [
    {
      title: "WAI-ARIA APG: Disclosure pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/",
    },
    {
      title: "HTML Standard: the popover attribute",
      url: "https://html.spec.whatwg.org/multipage/popover.html",
    },
    {
      title: "CSS Anchor Positioning",
      url: "https://www.w3.org/TR/css-anchor-position-1/",
    },
  ],
  implementation: {
    vanilla: "element",
    native: ["popover", "commandfor", "anchor-name", "position-area", "@starting-style"],
  },
  anatomy: [
    {
      part: "host",
      element: "bd-popover",
      description:
        "The <bd-popover> custom element that wires the behavior in vanilla pages. It draws nothing (display: contents).",
    },
    {
      part: "trigger",
      element: "button",
      description:
        "A .bd-button with aria-expanded and aria-controls that toggles the panel with command=toggle-popover.",
    },
    {
      part: "root",
      element: "div",
      description:
        'The panel, with popover="auto": in the top layer, closed by a click outside or Escape, placed next to the trigger.',
    },
  ],
  content: { children: ["text", "component:*"] },
  options: {
    open: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-expanded" },
      description:
        'Shown when the page loads: the trigger says aria-expanded="true" and the script opens the panel.',
    },
    placement: {
      type: "enum",
      values: PLACEMENTS,
      default: "bottom",
      reflect: { attribute: "data-bd-placement" },
      description:
        "Side of the trigger where the panel opens. It flips to the other side when there is no room, and shifts to stay on screen.",
      valueDescriptions: PLACEMENT_DESCRIPTIONS,
    },
    ...TRIGGER_OPTIONS,
  },
  passthrough: ["id"],
  states: [
    {
      name: "open",
      expose: { pseudo: ":popover-open", aria: { "aria-expanded": "true" } },
      description: "Shown; the trigger says aria-expanded=true.",
    },
  ],
  events: [
    {
      name: "open-change",
      detail: { open: "boolean", reason: "string" },
      description:
        "Opened or closed by the person: reason is trigger, escape, outside or programmatic.",
    },
    { name: "toggle", native: true, description: "The panel was shown or hidden." },
  ],
  keyboard: [
    {
      keys: ["Enter", "Space"],
      action: "On the trigger: opens or closes the panel.",
      native: true,
    },
    { keys: ["Escape"], action: "Closes the panel and returns focus to the trigger." },
    {
      keys: ["Tab"],
      action: "From the trigger into the panel, then on to the page after the trigger.",
      native: true,
    },
  ],
  aria: {
    role: "none on the panel; the trigger is a button",
    name: "The trigger is named by its label.",
    notes: [
      "The trigger carries aria-expanded and aria-controls.",
      "For a list of actions use a menu, which has the menu roles and arrow keys.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "surface.radius",
      description: "Corner radius.",
    },
    {
      name: "padding",
      type: "dimension",
      fallback: "surface.padding",
      description: "Inner spacing.",
    },
    { name: "bg", type: "color", fallback: "color.bg.overlay", description: "Background." },
    {
      name: "border-color",
      type: "color",
      fallback: "color.border.default",
      description: "The thin line around it; it replaces a drop shadow.",
    },
    {
      name: "offset",
      type: "dimension",
      fallback: "space.2",
      description: "Gap between the trigger and the panel.",
    },
  ],
  motion: {
    transitions:
      "Fades in and grows from motion.scale.enter over duration.fast with easing.enter; leaves the same way with easing.exit. Durations follow --bd-motion-scale. Without @starting-style it appears at once; without transition-behavior: allow-discrete it leaves at once.",
    reducedMotion: "It only fades: motion.scale.enter is 1.",
  },
  examples: [
    {
      id: "details",
      title: "Details",
      tree: {
        component: "popover",
        props: { id: "storage-details", open: true, label: "Storage details" },
        children: ["Files use 2.4 GB of 10 GB. Deleted files count until the trash is emptied."],
      },
    },
    {
      id: "with-actions",
      title: "With actions",
      tree: {
        component: "popover",
        props: {
          id: "share-options",
          label: "Share",
          icon: "external-link",
          placement: "bottom-start",
        },
        children: [
          "Anyone with the link can view.",
          {
            component: "button",
            props: { variant: "soft", tone: "accent", size: "sm" },
            children: [{ component: "icon", props: { name: "copy" } }, "Copy link"],
          },
        ],
      },
    },
    {
      id: "icon-only",
      title: "Icon trigger",
      tree: {
        component: "popover",
        props: {
          id: "chart-help",
          label: "About this chart",
          icon: "info",
          iconOnly: true,
          variant: "ghost",
          placement: "end-start",
        },
        children: ["Sessions are counted once per visitor and day."],
      },
    },
    {
      id: "above",
      title: "Above the trigger",
      tree: {
        component: "popover",
        props: { id: "draft-status", label: "Draft", size: "sm", placement: "top-start" },
        children: ["Saved 2 minutes ago. Only you can see drafts."],
      },
    },
  ],
  lint: [
    {
      id: "popover/actions-belong-in-menu",
      level: "warning",
      message: "A popover holding only a list of actions should be a menu.",
    },
    {
      id: "popover/icon-only-needs-icon",
      level: "error",
      message: "iconOnly needs an icon.",
    },
  ],
});
