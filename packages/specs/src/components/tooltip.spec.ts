import { defineSpec } from "../types.ts";

export const tooltip = defineSpec({
  specVersion: 1,
  name: "tooltip",
  title: "Tooltip",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  summary: "A short hint about a control, shown on hover or keyboard focus.",
  description:
    "Use a tooltip to add a few words about a control, such as the shortcut of an icon button. It never holds the only name of a control (an icon-only button still needs aria-label), links or buttons, or anything people must read: touch screens rarely show it. It opens after a short delay on hover, at once on keyboard focus, stays while the pointer moves onto it, and Escape closes it.",
  references: [
    {
      title: "WAI-ARIA APG: Tooltip pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/",
    },
    {
      title: "WCAG 2.2: 1.4.13 Content on Hover or Focus",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html",
    },
    {
      title: "HTML Standard: the popover attribute",
      url: "https://html.spec.whatwg.org/multipage/popover.html",
    },
  ],
  implementation: {
    vanilla: "element",
    native: ["popover", "anchor-name", "position-area", "@starting-style"],
  },
  anatomy: [
    {
      part: "host",
      element: "bd-tooltip",
      description:
        "The <bd-tooltip> custom element around the trigger that wires the behavior in vanilla pages. It draws nothing (display: contents).",
    },
    {
      part: "root",
      element: "div",
      role: "tooltip",
      description:
        'The hint, with popover="manual" so it never closes other popovers, placed next to the trigger.',
    },
  ],
  content: { children: ["component:button"] },
  options: {
    content: {
      type: "string",
      default: null,
      required: true,
      maxLength: 160,
      i18n: true,
      reflect: { element: true },
      description: "The hint: a few words, without links or formatting.",
    },
    placement: {
      type: "enum",
      values: ["top", "bottom", "start", "end"],
      default: "top",
      reflect: { attribute: "data-bd-placement" },
      description:
        "Side of the trigger where it shows. It flips to the other side when there is no room, and shifts to stay on screen.",
    },
    openDelay: {
      type: "number",
      default: 500,
      min: 0,
      max: 3000,
      step: 50,
      themeable: true,
      reflect: { attribute: "data-bd-open-delay", behavior: true },
      description:
        "Milliseconds the pointer rests on the trigger before it shows. Keyboard focus shows it at once.",
    },
    open: {
      type: "boolean",
      default: false,
      reflect: null,
      description: "Shown, for a controlled tooltip in an adapter.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "open",
      expose: { pseudo: ":popover-open" },
      description: "Shown.",
    },
  ],
  events: [
    {
      name: "open-change",
      detail: { open: "boolean", reason: "string" },
      description:
        "Shown or hidden: reason is hover, focus, blur, escape, outside or programmatic.",
    },
  ],
  keyboard: [{ keys: ["Escape"], action: "Hides the tooltip; nothing else closes." }],
  aria: {
    role: "tooltip",
    name: "None: its text describes the trigger.",
    notes: [
      "The trigger points at it with aria-describedby, added next to any it already has.",
      "Never on a natively disabled control, which gets no hover or focus: use focusableWhenDisabled.",
      "The pointer can move onto it without it closing (WCAG 1.4.13).",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "radius.sm",
      description: "Corner radius.",
    },
    {
      name: "bg",
      type: "color",
      fallback: "color.bg.inverse",
      description: "Background, in the opposite scheme so it stands out.",
    },
    {
      name: "fg",
      type: "color",
      fallback: "color.text.inverse",
      description: "Text, 4.5:1 on the background.",
    },
    {
      name: "offset",
      type: "dimension",
      fallback: "space.1",
      description: "Gap between the trigger and the tooltip.",
    },
  ],
  motion: {
    transitions:
      "Fades in and slides motion.distance.sm away from the trigger over duration.fast with easing.enter; fades out with easing.exit. Durations follow --bd-motion-scale. Without @starting-style it appears at once; without transition-behavior: allow-discrete it leaves at once.",
    reducedMotion: "It only fades: motion.distance.sm is 0.",
  },
  examples: [
    {
      id: "icon-button",
      title: "On an icon button",
      tree: {
        component: "tooltip",
        props: { id: "copy-hint", content: "Copy link (Ctrl+C)" },
        children: [
          {
            component: "button",
            props: { variant: "ghost", "aria-label": "Copy link" },
            children: [{ component: "icon", props: { name: "copy" } }],
          },
        ],
      },
    },
    {
      id: "below",
      title: "Below",
      tree: {
        component: "tooltip",
        props: {
          id: "publish-hint",
          content: "Visible to everyone in the team",
          placement: "bottom",
        },
        children: [{ component: "button", children: ["Publish"] }],
      },
    },
    {
      id: "disabled-reason",
      title: "Why a control is disabled",
      tree: {
        component: "tooltip",
        props: {
          id: "export-hint",
          content: "Add a page to export",
          placement: "end",
          openDelay: 200,
        },
        children: [
          {
            component: "button",
            props: { disabled: true, focusableWhenDisabled: true },
            children: ["Export"],
          },
        ],
      },
    },
  ],
  lint: [
    {
      id: "tooltip/not-on-disabled",
      level: "error",
      message:
        "A natively disabled control gets no hover or focus, so its tooltip never shows: use focusableWhenDisabled.",
    },
    {
      id: "tooltip/not-the-name",
      level: "warning",
      message: "A tooltip describes; an icon-only trigger still needs aria-label.",
    },
    {
      id: "tooltip/one-trigger",
      level: "error",
      message: "A tooltip wraps exactly one trigger.",
    },
  ],
});
