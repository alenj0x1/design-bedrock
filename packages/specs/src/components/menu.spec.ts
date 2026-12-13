import { defineSpec } from "../types.ts";
import { PLACEMENT_DESCRIPTIONS, PLACEMENTS, TRIGGER_OPTIONS } from "./anchored.ts";
import { ICON_NAMES } from "./icon.spec.ts";

const MENU_APG = {
  title: "WAI-ARIA APG: Menu button pattern",
  url: "https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/",
};

export const menu = defineSpec({
  specVersion: 1,
  name: "menu",
  title: "Menu",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  summary: "A list of actions that opens from a button: edit, duplicate, delete.",
  description:
    "Use a menu for actions or choices about one thing, when there are too many to show as buttons. Each item says its action. The arrow keys move between items and typing jumps to an item by its first letters. For navigation between pages use links; for picking a value in a form use a select; for free content use a popover.",
  references: [
    MENU_APG,
    {
      title: "WAI-ARIA APG: Menu and menubar pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/menubar/",
    },
    {
      title: "HTML Standard: the popover attribute",
      url: "https://html.spec.whatwg.org/multipage/popover.html",
    },
  ],
  implementation: {
    vanilla: "element",
    native: ["popover", "commandfor", "anchor-name", "position-area", "@starting-style"],
  },
  anatomy: [
    {
      part: "host",
      element: "bd-menu",
      description:
        "The <bd-menu> custom element that wires the behavior in vanilla pages. It draws nothing (display: contents).",
    },
    {
      part: "trigger",
      element: "button",
      description:
        'A .bd-button with aria-haspopup="menu", aria-expanded and aria-controls, and a chevron after its label.',
    },
    {
      part: "root",
      element: "div",
      role: "menu",
      description: 'The list, with popover="auto", labelled by the trigger and placed next to it.',
    },
    {
      part: "item",
      element: ["button", "a"],
      role: "menuitem",
      description: "An action: a menu-item component.",
    },
    {
      part: "separator",
      element: "div",
      role: "separator",
      description: "A line between groups: a menu-separator component.",
    },
  ],
  content: { children: ["component:menu-item", "component:menu-separator"] },
  options: {
    open: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-expanded" },
      description:
        'Shown when the page loads: the trigger says aria-expanded="true" and the script opens the menu.',
    },
    placement: {
      type: "enum",
      values: PLACEMENTS,
      default: "bottom-start",
      reflect: { attribute: "data-bd-placement" },
      description:
        "Side of the trigger where the menu opens. It flips to the other side when there is no room, and shifts to stay on screen.",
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
        "Opened or closed by the person: reason is trigger, escape, outside, select or programmatic.",
    },
    {
      name: "select",
      cancelable: true,
      detail: { value: "string | null", checked: "boolean | null" },
      description:
        "Fired on the item that was activated. Cancel it (or the click) to keep the menu open.",
    },
  ],
  keyboard: [
    {
      keys: ["Enter", "Space", "ArrowDown"],
      action: "On the trigger: opens the menu and focuses the first item.",
    },
    { keys: ["ArrowUp"], action: "On the trigger: opens the menu and focuses the last item." },
    { keys: ["ArrowDown", "ArrowUp"], action: "Next or previous item, wrapping at the ends." },
    { keys: ["Home", "End"], action: "First or last item." },
    { keys: ["A-Z"], action: "The next item whose label starts with the letters typed." },
    { keys: ["Enter", "Space"], action: "Activates the item and closes the menu." },
    { keys: ["Escape"], action: "Closes the menu and returns focus to the trigger." },
    { keys: ["Tab"], action: "Closes the menu and moves on from the trigger." },
  ],
  aria: {
    role: "menu, with menuitem, menuitemcheckbox or menuitemradio items",
    name: "From the trigger, through aria-labelledby.",
    notes: [
      'The trigger has aria-haspopup="menu", aria-expanded and aria-controls.',
      "Disabled items stay focusable with aria-disabled, so people can find them; they do nothing.",
      "Items are out of the tab order (tabindex=-1); the arrow keys move focus between them.",
    ],
  },
  tokens: [
    {
      name: "radius",
      type: "dimension",
      fallback: "surface.radius",
      description: "Corner radius of the list.",
    },
    { name: "bg", type: "color", fallback: "color.bg.overlay", description: "Background." },
    {
      name: "border-color",
      type: "color",
      fallback: "color.border.default",
      description: "The thin line around it; it replaces a drop shadow.",
    },
    {
      name: "item-radius",
      type: "dimension",
      fallback: "control.radius",
      description: "Corner radius of the highlighted item.",
    },
    {
      name: "item-hover-bg",
      type: "color",
      fallback: "color.bg.subtle-hover",
      description: "Background of the item under the pointer or with focus.",
    },
    {
      name: "offset",
      type: "dimension",
      fallback: "space.1",
      description: "Gap between the trigger and the list.",
    },
  ],
  motion: {
    transitions:
      "Fades in and grows from motion.scale.enter over duration.fast with easing.enter; leaves the same way with easing.exit. Durations follow --bd-motion-scale. Without @starting-style it appears at once; without transition-behavior: allow-discrete it leaves at once.",
    reducedMotion: "It only fades: motion.scale.enter is 1.",
  },
  examples: [
    {
      id: "actions",
      title: "Actions",
      tree: {
        component: "menu",
        props: { id: "project-actions", open: true, label: "Actions" },
        children: [
          { component: "menu-item", props: { icon: "edit" }, children: ["Rename"] },
          { component: "menu-item", props: { icon: "copy" }, children: ["Duplicate"] },
          { component: "menu-item", props: { disabled: true }, children: ["Move to team"] },
          { component: "menu-separator" },
          {
            component: "menu-item",
            props: { icon: "trash", tone: "danger" },
            children: ["Delete"],
          },
        ],
      },
    },
    {
      id: "more",
      title: "More actions",
      tree: {
        component: "menu",
        props: {
          id: "row-actions",
          label: "More actions",
          icon: "dots",
          iconOnly: true,
          variant: "ghost",
          placement: "bottom-end",
        },
        children: [
          { component: "menu-item", children: ["Open"] },
          {
            component: "menu-item",
            props: { as: "a", href: "/projects/42", icon: "external-link" },
            children: ["Open in a new view"],
          },
          { component: "menu-item", children: ["Copy link"] },
        ],
      },
    },
    {
      id: "checkable",
      title: "Options that stay on",
      tree: {
        component: "menu",
        props: { id: "view-options", label: "View", icon: "eye" },
        children: [
          {
            component: "menu-item",
            props: { kind: "checkbox", checked: true, value: "grid" },
            children: ["Show grid"],
          },
          {
            component: "menu-item",
            props: { kind: "checkbox", value: "rulers" },
            children: ["Show rulers"],
          },
          { component: "menu-separator" },
          {
            component: "menu-item",
            props: { kind: "radio", checked: true, value: "fit" },
            children: ["Fit to screen"],
          },
          {
            component: "menu-item",
            props: { kind: "radio", value: "actual" },
            children: ["Actual size"],
          },
        ],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: {
        component: "menu",
        props: { id: "sort-menu", label: "Sort", size: "sm", variant: "ghost" },
        children: [
          { component: "menu-item", props: { value: "name" }, children: ["Name"] },
          { component: "menu-item", props: { value: "date" }, children: ["Date modified"] },
          { component: "menu-item", props: { value: "size" }, children: ["Size"] },
        ],
      },
    },
  ],
  lint: [
    {
      id: "menu/icon-only-needs-icon",
      level: "error",
      message: "iconOnly needs an icon.",
    },
    {
      id: "menu/not-for-navigation",
      level: "warning",
      message: "A menu made only of links is navigation: use a list of links instead.",
    },
    {
      id: "menu/one-radio-group-per-section",
      level: "warning",
      message: "Radio items between two separators form one group; separate each group.",
    },
  ],
});

export const menuItem = defineSpec({
  specVersion: 1,
  name: "menu-item",
  title: "Menu item",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  partOf: { component: "menu", part: "item" },
  summary: "One action in a menu, or an option that is on or off.",
  description:
    "The label says the action. A checkbox item turns something on or off; radio items between two separators pick one of a group. Render it as a link (as: a) when it goes to another page.",
  references: [MENU_APG],
  implementation: { vanilla: "css", native: ["button", "a"] },
  anatomy: [
    {
      part: "root",
      element: ["button", "a"],
      role: "menuitem",
      description:
        "A .bd-menu__item: a <button>, or <a href> when it navigates. Out of the tab order.",
    },
    {
      part: "check",
      element: "svg",
      when: "kind",
      description: "The check mark of a checkbox or radio item, drawn when it is checked.",
    },
    {
      part: "label",
      element: "span",
      description: "The text, cut with an ellipsis when it is too long.",
    },
  ],
  content: { children: ["text"] },
  options: {
    kind: {
      type: "enum",
      values: ["item", "checkbox", "radio"],
      default: "item",
      reflect: { attribute: "role" },
      description: "Writes role=menuitem, menuitemcheckbox or menuitemradio.",
      valueDescriptions: {
        item: "An action.",
        checkbox: "An option that is on or off.",
        radio: "One choice of a group, between separators.",
      },
    },
    checked: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-checked" },
      description: "A checkbox or radio item that is on.",
    },
    disabled: {
      type: "boolean",
      default: false,
      reflect: { attribute: "aria-disabled" },
      description: "Not available now. It stays focusable so people can find it, and does nothing.",
    },
    tone: {
      type: "enum",
      values: ["neutral", "danger"],
      default: "neutral",
      reflect: { attribute: "data-bd-tone" },
      description: "danger for destructive actions, such as delete.",
    },
    icon: {
      type: "enum",
      values: ICON_NAMES,
      default: null,
      reflect: { element: true },
      description: "An icon before the label.",
    },
    as: {
      type: "enum",
      values: ["button", "a"],
      default: "button",
      reflect: { element: true },
      description: "Renders a link when the item navigates. Needs href.",
    },
    href: {
      type: "url",
      default: null,
      requires: { as: "a" },
      reflect: { attribute: "href" },
      maxLength: 2000,
      description: "Destination of a link item: http, https, mailto or a relative URL.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 200,
      reflect: { attribute: "data-bd-value" },
      description: "Sent as detail.value in the select event.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over it; moving the pointer also moves focus to it.",
    },
    {
      name: "focus",
      expose: { pseudo: ":focus" },
      description: "The current item, reached with the arrow keys or the pointer.",
    },
    {
      name: "disabled",
      expose: { aria: { "aria-disabled": "true" } },
      description: "Not available: dimmed, focusable, does nothing.",
    },
    {
      name: "checked",
      expose: { aria: { "aria-checked": "true" } },
      description: "A checkbox or radio item that is on: shows its check mark.",
    },
  ],
  events: [
    {
      name: "click",
      native: true,
      description: "Activates the item; the menu fires select and closes.",
    },
  ],
  keyboard: [{ keys: ["Enter", "Space"], action: "Activates the item." }],
  aria: {
    role: "menuitem, menuitemcheckbox or menuitemradio",
    name: "From its text.",
    notes: ["aria-checked on checkbox and radio items, always present on them."],
  },
  tokens: [],
  motion: {
    transitions: "Background over duration.fast with easing.standard.",
    reducedMotion: "Color changes stay (nothing moves).",
  },
  examples: [
    { id: "default", title: "Action", tree: { component: "menu-item", children: ["Rename"] } },
    {
      id: "checkbox",
      title: "On or off",
      tree: {
        component: "menu-item",
        props: { kind: "checkbox", checked: true },
        children: ["Show grid"],
      },
    },
    {
      id: "danger",
      title: "Destructive",
      tree: {
        component: "menu-item",
        props: { tone: "danger", icon: "trash" },
        children: ["Delete"],
      },
    },
  ],
  lint: [
    {
      id: "menu-item/link-needs-href",
      level: "error",
      message: 'as="a" needs href; without it, use a button item.',
    },
  ],
});

export const menuSeparator = defineSpec({
  specVersion: 1,
  name: "menu-separator",
  title: "Menu separator",
  status: "experimental",
  since: "0.2.0",
  category: "overlays",
  partOf: { component: "menu", part: "separator" },
  summary: "A thin line between groups of menu items.",
  description:
    "Groups related items and closes a group of radio items. Never the first or last child of a menu.",
  references: [MENU_APG],
  implementation: { vanilla: "css", native: [] },
  anatomy: [
    {
      part: "root",
      element: "div",
      role: "separator",
      description: "A .bd-menu__separator: a line the arrow keys skip.",
    },
  ],
  content: { children: [] },
  options: {},
  passthrough: [],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "separator",
    name: "None.",
    notes: ["Not focusable."],
  },
  tokens: [],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [{ id: "default", title: "Separator", tree: { component: "menu-separator" } }],
  lint: [],
});
