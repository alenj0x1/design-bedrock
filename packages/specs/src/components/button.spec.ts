import { defineSpec } from "../types.ts";

export const button = defineSpec({
  specVersion: 1,
  name: "button",
  title: "Button",
  status: "experimental",
  since: "0.2.0",
  category: "actions",
  summary: "Starts an action where the person is: save, send, open a dialog.",
  description:
    'Use a button for actions. When it takes the person to another page, render it as a link (as: "a") so it keeps link semantics. The label says the action ("Save changes"), not the content. One solid accent button per view, for its main action.',
  references: [
    {
      title: "WAI-ARIA APG: Button pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/button/",
    },
    {
      title: "HTML Standard: the button element",
      url: "https://html.spec.whatwg.org/multipage/form-elements.html#the-button-element",
    },
    {
      title: "WCAG 2.2: 2.5.8 Target Size (Minimum)",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html",
    },
  ],
  implementation: { vanilla: "css", native: ["button", "a"] },
  anatomy: [
    {
      part: "root",
      element: ["button", "a"],
      role: "button",
      description:
        "The control: a native <button>, or <a href> when it navigates (then its role is link).",
    },
    {
      part: "spinner",
      element: "::after",
      when: "loading",
      description:
        "Drawn by CSS over the content while loading. The text stays in place, hidden, so the width does not change.",
    },
  ],
  content: { children: ["text", "component:icon"] },
  options: {
    variant: {
      type: "enum",
      values: ["solid", "soft", "outline", "ghost"],
      default: "outline",
      reflect: { attribute: "data-bd-variant" },
      description: "Visual weight of the action.",
      valueDescriptions: {
        solid:
          "Filled with the tone: the main action of a view (accent) or a confirmed destructive one (danger).",
        soft: "A light fill of the tone, for secondary actions that still stand out.",
        outline: "A thin border: any other action.",
        ghost: "No fill or border until hovered: toolbars and dense rows.",
      },
    },
    tone: {
      type: "enum",
      values: ["neutral", "accent", "danger"],
      default: "neutral",
      reflect: { attribute: "data-bd-tone" },
      description: "Color role of the action.",
      valueDescriptions: {
        neutral: "Grays: most actions.",
        accent: "The theme's accent color.",
        danger: "Destructive actions, such as delete.",
      },
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Height, text size and padding. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
    as: {
      type: "enum",
      values: ["button", "a"],
      default: "button",
      reflect: { element: true },
      description: "Renders a link when the action navigates. Needs href.",
    },
    href: {
      type: "url",
      default: null,
      requires: { as: "a" },
      reflect: { attribute: "href" },
      maxLength: 2000,
      description: "Destination of a link button: http, https, mailto or a relative URL.",
    },
    type: {
      type: "enum",
      values: ["button", "submit", "reset"],
      default: "button",
      requires: { as: "button" },
      reflect: { attribute: "type" },
      description:
        "HTML defaults to submit; here it defaults to button, so a button inside a form never submits by accident.",
    },
    disabled: {
      type: "boolean",
      default: false,
      requires: { as: "button" },
      reflect: { attribute: "disabled" },
      description:
        "The action is not available. It leaves the tab order unless focusableWhenDisabled is set.",
    },
    focusableWhenDisabled: {
      type: "boolean",
      default: false,
      themeable: true,
      reflect: null,
      description:
        "Keeps a disabled button in the tab order (aria-disabled instead of disabled) so a description can explain why.",
    },
    loading: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-loading" },
      description:
        "The action is running. The button keeps focus and ignores clicks; a spinner covers the text.",
    },
    loadingLabel: {
      type: "string",
      default: "Loading",
      maxLength: 80,
      i18n: true,
      reflect: null,
      description: "Announced politely when loading starts.",
    },
    pressed: {
      type: "boolean",
      default: null,
      reflect: { attribute: "aria-pressed" },
      description:
        "Makes it a toggle button. null: not a toggle. The label must not change with the state.",
    },
    fullWidth: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-full-width" },
      description: "Fills the width of its container, as in narrow forms and dialogs on phones.",
    },
  },
  passthrough: [
    "id",
    "name",
    "value",
    "form",
    "title",
    "target",
    "rel",
    "aria-label",
    "aria-labelledby",
    "aria-describedby",
    "aria-haspopup",
    "aria-expanded",
    "aria-controls",
    "commandfor",
    "command",
    "popovertarget",
    "popovertargetaction",
  ],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description:
        "A pointer is over it. Only on devices that can hover, so touch screens do not keep it lit.",
    },
    { name: "active", expose: { pseudo: ":active" }, description: "Being pressed." },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: shows the focus ring.",
    },
    {
      name: "disabled",
      expose: { pseudo: ":disabled", aria: { "aria-disabled": "true" } },
      description:
        "Not available: :disabled when disabled, aria-disabled when focusableWhenDisabled is also set.",
    },
    {
      name: "loading",
      expose: { data: "data-bd-loading", aria: { "aria-disabled": "true" } },
      description: "Running: spinner over the hidden text, focus kept, clicks ignored.",
    },
    {
      name: "pressed",
      expose: { aria: { "aria-pressed": "true" } },
      description: "A toggle button that is on.",
    },
  ],
  events: [
    {
      name: "click",
      native: true,
      description:
        "The native click. Not fired when disabled; swallowed while aria-disabled is true (loading or focusableWhenDisabled).",
    },
    {
      name: "pressed-change",
      cancelable: true,
      detail: { pressed: "boolean" },
      description:
        "A toggle was activated. detail.pressed is the new value; cancel the event to keep the current one.",
    },
  ],
  keyboard: [
    { keys: ["Enter"], action: "Activates the button.", native: true },
    { keys: ["Space"], action: "Activates the button (not a link).", native: true },
  ],
  aria: {
    role: "button (implicit), or link when as is a",
    name: "From its text; aria-label or aria-labelledby when it only has an icon.",
    notes: [
      "Never role=button on a div or span: use the native element.",
      "aria-pressed only on toggles, and the label does not change with it.",
      "aria-haspopup, aria-expanded and aria-controls are set by the component that owns the popup.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "control.radius",
      description: "Corner radius.",
    },
    {
      name: "font-weight",
      type: "fontWeight",
      fallback: "font.weight.medium",
      description: "Weight of the label.",
    },
    {
      name: "border-width",
      type: "dimension",
      fallback: "control.border-width",
      description: "Never 0: in forced colors the border is what outlines the button.",
    },
    {
      name: "pressed-bg",
      type: "color",
      fallback: "color.accent.soft",
      description: "Fill of a toggle button that is on.",
    },
    {
      name: "pressed-fg",
      type: "color",
      fallback: "color.accent.text",
      description: "Text of a toggle button that is on.",
    },
  ],
  contrast: [{ foreground: "button.pressed-fg", backgrounds: ["button.pressed-bg"], minimum: 4.5 }],
  motion: {
    transitions: "Fill, border and text colors over duration.fast with easing.standard.",
    reducedMotion: "Color changes stay (nothing moves). The spinner pulses instead of turning.",
  },
  examples: [
    {
      id: "main",
      title: "Main action",
      tree: {
        component: "button",
        props: { variant: "solid", tone: "accent" },
        children: ["Save changes"],
      },
    },
    { id: "default", title: "Other action", tree: { component: "button", children: ["Cancel"] } },
    {
      id: "soft",
      title: "Secondary action",
      tree: {
        component: "button",
        props: { variant: "soft", tone: "accent" },
        children: ["Invite"],
      },
    },
    {
      id: "ghost",
      title: "Toolbar action",
      tree: { component: "button", props: { variant: "ghost" }, children: ["Duplicate"] },
    },
    {
      id: "danger",
      title: "Destructive action",
      tree: {
        component: "button",
        props: { variant: "solid", tone: "danger" },
        children: ["Delete project"],
      },
    },
    {
      id: "icon-only",
      title: "Icon only",
      tree: {
        component: "button",
        props: { variant: "ghost", "aria-label": "Close" },
        children: [{ component: "icon", props: { name: "x" } }],
      },
    },
    {
      id: "with-icon",
      title: "Icon and text",
      tree: {
        component: "button",
        children: [{ component: "icon", props: { name: "plus" } }, "New project"],
      },
    },
    {
      id: "loading",
      title: "Loading",
      tree: {
        component: "button",
        props: { variant: "solid", tone: "accent", loading: true },
        children: ["Save changes"],
      },
    },
    {
      id: "disabled",
      title: "Disabled",
      tree: { component: "button", props: { disabled: true }, children: ["Publish"] },
    },
    {
      id: "disabled-focusable",
      title: "Disabled, still focusable",
      tree: {
        component: "button",
        props: { disabled: true, focusableWhenDisabled: true },
        children: ["Publish"],
      },
    },
    {
      id: "toggle",
      title: "Toggle",
      tree: { component: "button", props: { pressed: false }, children: ["Bold"] },
    },
    {
      id: "link",
      title: "Link that looks like a button",
      tree: {
        component: "button",
        props: { as: "a", href: "/projects/new" },
        children: ["New project"],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: { component: "button", props: { size: "sm" }, children: ["Edit"] },
    },
  ],
  lint: [
    {
      id: "button/accessible-name",
      level: "error",
      message: "An icon-only button needs aria-label or aria-labelledby.",
    },
    {
      id: "button/link-needs-href",
      level: "error",
      message: 'as="a" needs href; without it, use a button.',
    },
    {
      id: "button/one-main-action",
      level: "warning",
      message: "More than one solid accent button in a view: keep one main action.",
    },
  ],
});
