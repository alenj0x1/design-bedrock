import { defineSpec } from "../types.ts";

export const tabs = defineSpec({
  specVersion: 1,
  name: "tabs",
  title: "Tabs",
  status: "experimental",
  since: "0.2.0",
  category: "navigation",
  summary: "Switches between views of the same thing, one panel at a time.",
  description:
    "Use tabs for sibling views of one subject (Profile, Security, Billing) that people compare or visit in any order. Not for steps of a process, and not to move between pages: use links for that. Keep labels short. With more tabs than fit, the list scrolls (with the mouse wheel too), its edges fade where tabs are hidden, and a selected or focused tab scrolls fully into view; labels are never cut. Each panel is a tab-panel child with its label.",
  references: [
    { title: "WAI-ARIA APG: Tabs pattern", url: "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/" },
    {
      title: "WAI-ARIA APG: Developing a keyboard interface (roving tabindex)",
      url: "https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/",
    },
  ],
  implementation: { vanilla: "element", native: ["button"] },
  anatomy: [
    {
      part: "root",
      element: "bd-tabs",
      description:
        "The <bd-tabs> element, without shadow DOM: it holds the list and the panels, and adds the keyboard in vanilla pages.",
    },
    {
      part: "list",
      element: "div",
      role: "tablist",
      description: "The row (or column) of tabs, named by label.",
    },
    {
      part: "tab",
      element: "button",
      role: "tab",
      description:
        "One per panel, with its label. Only the selected tab is in the tab order (roving tabindex); a 2 px line marks it.",
    },
    {
      part: "indicator",
      element: "::after",
      when: "selected",
      description: "The line under the selected tab, or beside it when vertical.",
    },
  ],
  content: { children: ["component:tab-panel"] },
  options: {
    label: {
      type: "string",
      default: null,
      required: true,
      maxLength: 120,
      i18n: true,
      reflect: { attribute: "aria-label" },
      description:
        "Names the tab list for screen readers, such as Account settings: the aria-label of the list.",
    },
    value: {
      type: "string",
      default: null,
      maxLength: 64,
      reflect: null,
      description:
        "The value of the selected panel. When not set, or when it names no enabled panel, the first enabled panel is selected.",
    },
    orientation: {
      type: "enum",
      values: ["horizontal", "vertical"],
      default: "horizontal",
      reflect: { attribute: "data-bd-orientation" },
      description: "Tabs in a row above the panels, or in a column beside them.",
      valueDescriptions: {
        horizontal: "A row of tabs; Left and Right move between them.",
        vertical: "A column at the start side; Up and Down move between them.",
      },
    },
    activation: {
      type: "enum",
      values: ["automatic", "manual"],
      default: "automatic",
      themeable: true,
      reflect: { attribute: "data-bd-activation", behavior: true },
      description: "Whether moving with the arrows also shows the panel.",
      valueDescriptions: {
        automatic: "The arrows select as they move: for panels that show at once.",
        manual:
          "The arrows only move focus; Enter or Space selects: for panels that take time to load.",
      },
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Height and text size of the tabs. When not set it follows the nearest data-bd-size scope.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "selected",
      expose: { aria: { "aria-selected": "true" } },
      description: "The tab whose panel shows: strong text and the indicator line.",
    },
    {
      name: "hover",
      expose: { pseudo: ":hover" },
      media: "(hover: hover)",
      description: "A pointer is over a tab: its text darkens, no fill.",
    },
    {
      name: "focus-visible",
      expose: { pseudo: ":focus-visible" },
      description: "Focused from the keyboard: the focus ring, on a tab or a panel.",
    },
    {
      name: "disabled",
      expose: { pseudo: ":disabled" },
      description: "A tab whose panel cannot be opened: skipped by the arrows.",
    },
    {
      name: "overflow-start",
      expose: { data: "data-bd-overflow-start" },
      description:
        "Set by script on the list when tabs are hidden before its start edge: that edge fades.",
    },
    {
      name: "overflow-end",
      expose: { data: "data-bd-overflow-end" },
      description:
        "Set by script on the list when tabs are hidden past its end edge: that edge fades.",
    },
  ],
  events: [
    {
      name: "change",
      cancelable: true,
      detail: { value: "string", index: "number" },
      description:
        "A tab was activated. detail.value is the panel's value (its index when it has none); cancel the event to keep the current panel.",
    },
  ],
  keyboard: [
    {
      keys: ["ArrowRight", "ArrowLeft"],
      action:
        "Horizontal: moves to the next or previous tab, wrapping around; reversed in right-to-left text. Selects it unless activation is manual.",
    },
    {
      keys: ["ArrowDown", "ArrowUp"],
      action: "Vertical: moves to the next or previous tab, wrapping around.",
    },
    { keys: ["Home", "End"], action: "Moves to the first or last enabled tab." },
    {
      keys: ["Enter", "Space"],
      action: "Selects the focused tab (needed with manual activation).",
      native: true,
    },
    { keys: ["Tab"], action: "Leaves the list for the selected panel.", native: true },
  ],
  aria: {
    role: "tablist, tab and tabpanel",
    name: "The list from label; each tab from its text; each panel from its tab (aria-labelledby).",
    notes: [
      "Each tab has aria-controls pointing at its panel, and aria-selected.",
      "Panels have tabindex=0 so the keyboard reaches panels without focusable content, and hidden when not selected.",
      "aria-orientation=vertical on a vertical list.",
    ],
  },
  tokens: [
    {
      name: "indicator",
      type: "color",
      fallback: "color.accent.indicator",
      description: "The line that marks the selected tab.",
    },
    {
      name: "indicator-width",
      type: "dimension",
      fallback: "border-width.thick",
      description: "Thickness of that line.",
    },
    {
      name: "line",
      type: "color",
      fallback: "color.border.default",
      description: "The thin line along the list.",
    },
    {
      name: "font-weight",
      type: "fontWeight",
      fallback: "font.weight.medium",
      description: "Weight of every tab, so selecting one does not change its width.",
    },
  ],
  motion: {
    transitions:
      "Text color over duration.fast with easing.standard. The indicator does not slide.",
    reducedMotion: "Nothing moves.",
  },
  examples: [
    {
      id: "default",
      title: "Settings sections",
      tree: {
        component: "tabs",
        props: { label: "Account settings", id: "account" },
        children: [
          {
            component: "tab-panel",
            props: { label: "Profile" },
            children: [{ component: "text", children: ["Your name and photo."] }],
          },
          {
            component: "tab-panel",
            props: { label: "Security" },
            children: [{ component: "text", children: ["Password and two-step sign-in."] }],
          },
          {
            component: "tab-panel",
            props: { label: "Billing" },
            children: [{ component: "text", children: ["Plan, invoices and payment."] }],
          },
        ],
      },
    },
    {
      id: "selected",
      title: "Another panel selected",
      tree: {
        component: "tabs",
        props: { label: "Report period", id: "period", value: "month" },
        children: [
          { component: "tab-panel", props: { label: "Week", value: "week" }, children: ["Week"] },
          {
            component: "tab-panel",
            props: { label: "Month", value: "month" },
            children: ["Month"],
          },
          { component: "tab-panel", props: { label: "Year", value: "year" }, children: ["Year"] },
        ],
      },
    },
    {
      id: "disabled",
      title: "A disabled tab",
      tree: {
        component: "tabs",
        props: { label: "Project", id: "project" },
        children: [
          { component: "tab-panel", props: { label: "Overview" }, children: ["Overview"] },
          {
            component: "tab-panel",
            props: { label: "Deploys", disabled: true },
            children: ["Deploys"],
          },
          { component: "tab-panel", props: { label: "Logs" }, children: ["Logs"] },
        ],
      },
    },
    {
      id: "manual",
      title: "Manual activation",
      tree: {
        component: "tabs",
        props: { label: "Reports", id: "reports", activation: "manual" },
        children: [
          { component: "tab-panel", props: { label: "Traffic" }, children: ["Traffic"] },
          { component: "tab-panel", props: { label: "Revenue" }, children: ["Revenue"] },
        ],
      },
    },
    {
      id: "vertical",
      title: "Vertical",
      tree: {
        component: "tabs",
        props: { label: "Preferences", id: "prefs", orientation: "vertical" },
        children: [
          {
            component: "tab-panel",
            props: { label: "General" },
            children: [{ component: "text", children: ["Language and region."] }],
          },
          {
            component: "tab-panel",
            props: { label: "Notifications" },
            children: [{ component: "text", children: ["Email and push."] }],
          },
          {
            component: "tab-panel",
            props: { label: "Privacy" },
            children: [{ component: "text", children: ["Who can see your profile."] }],
          },
        ],
      },
    },
    {
      id: "small",
      title: "Small",
      tree: {
        component: "tabs",
        props: { label: "Code sample", id: "sample", size: "sm" },
        children: [
          { component: "tab-panel", props: { label: "React" }, children: ["React"] },
          { component: "tab-panel", props: { label: "HTML" }, children: ["HTML"] },
        ],
      },
    },
  ],
  lint: [
    {
      id: "tabs/one-panel",
      level: "warning",
      message: "Tabs with a single panel: show the content without tabs.",
    },
    {
      id: "tabs/unique-values",
      level: "error",
      message: "Two panels share a value: each value selects one panel.",
    },
  ],
});
