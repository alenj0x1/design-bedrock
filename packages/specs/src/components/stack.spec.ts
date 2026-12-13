import { defineSpec } from "../types.ts";

/** The steps of the space scale a layout gap can take: `space.<step>`. */
export const SPACE_STEPS = ["0", "1", "2", "3", "4", "5", "6", "8", "10", "12", "16"] as const;

export const stack = defineSpec({
  specVersion: 1,
  name: "stack",
  title: "Stack",
  status: "experimental",
  since: "0.2.0",
  category: "structure",
  summary: "Lays out its children in a column or a row with even space between them.",
  description:
    "The basic layout block of a screen: a column of sections, a row of buttons, a form. Space comes from the gap, never from margins on the children. Rows can wrap so nothing leaves the screen on a phone. For columns of equal width, use grid.",
  references: [
    {
      title: "CSS Flexible Box Layout",
      url: "https://www.w3.org/TR/css-flexbox-1/",
    },
  ],
  implementation: {
    vanilla: "css",
    native: ["div", "section", "header", "footer", "main", "nav", "form"],
  },
  anatomy: [
    {
      part: "root",
      element: ["div", "section", "header", "footer", "main", "nav", "form"],
      description: "A flex container. Its children may shrink below their content width.",
    },
  ],
  content: { children: ["component:*"] },
  options: {
    as: {
      type: "enum",
      values: ["div", "section", "header", "footer", "main", "nav", "form"],
      default: "div",
      reflect: { element: true },
      description: "The element, for the meaning of the region. A form needs action.",
    },
    direction: {
      type: "enum",
      values: ["column", "row"],
      default: "column",
      reflect: { attribute: "data-bd-direction" },
      description: "Children one under the other, or side by side.",
    },
    gap: {
      type: "enum",
      values: SPACE_STEPS,
      default: "4",
      reflect: { attribute: "data-bd-gap" },
      description: "Space between children: a step of the space scale (4 is 1rem by default).",
    },
    align: {
      type: "enum",
      values: ["stretch", "start", "center", "end", "baseline"],
      default: "stretch",
      reflect: { attribute: "data-bd-align" },
      description: "Where children sit across the direction (align-items).",
    },
    justify: {
      type: "enum",
      values: ["start", "center", "end", "between"],
      default: "start",
      reflect: { attribute: "data-bd-justify" },
      description: "Where children sit along the direction; between spreads them to both ends.",
    },
    wrap: {
      type: "boolean",
      default: false,
      reflect: { attribute: "data-bd-wrap" },
      description: "Lets a row wrap onto more lines when it does not fit.",
    },
    action: {
      type: "url",
      default: null,
      maxLength: 2000,
      requires: { as: "form" },
      reflect: { attribute: "action" },
      description: "Where a form is sent: http, https, mailto or a relative URL.",
    },
    method: {
      type: "enum",
      values: ["get", "post"],
      default: "get",
      requires: { as: "form" },
      reflect: { attribute: "method" },
      description: "How a form is sent.",
    },
  },
  passthrough: ["id", "aria-label", "aria-labelledby"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "From the element: none, region, banner, contentinfo, main, navigation or form.",
    name: "aria-label or aria-labelledby for nav, form and section.",
    notes: ["Two nav or form regions on one page need different names."],
  },
  tokens: [],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "column",
      title: "Column",
      tree: {
        component: "stack",
        children: [
          { component: "heading", props: { level: 2 }, children: ["Team"] },
          {
            component: "text",
            props: { tone: "secondary" },
            children: ["People who can edit this project."],
          },
        ],
      },
    },
    {
      id: "row",
      title: "Row of actions",
      tree: {
        component: "stack",
        props: { direction: "row", gap: "2", justify: "end", wrap: true },
        children: [
          { component: "button", children: ["Cancel"] },
          { component: "button", props: { variant: "solid", tone: "accent" }, children: ["Save"] },
        ],
      },
    },
    {
      id: "between",
      title: "Spread to both ends",
      tree: {
        component: "stack",
        props: { as: "header", direction: "row", justify: "between", align: "center" },
        children: [
          { component: "heading", props: { level: 1, size: "xl" }, children: ["Projects"] },
          {
            component: "button",
            props: { variant: "solid", tone: "accent" },
            children: [{ component: "icon", props: { name: "plus" } }, "New project"],
          },
        ],
      },
    },
    {
      id: "nested",
      title: "Nested stacks",
      tree: {
        component: "stack",
        props: { as: "section", gap: "6", "aria-label": "Profile" },
        children: [
          {
            component: "stack",
            props: { gap: "1" },
            children: [
              { component: "heading", props: { level: 2, size: "lg" }, children: ["Profile"] },
              {
                component: "text",
                props: { tone: "muted", size: "sm" },
                children: ["Shown to people in your team."],
              },
            ],
          },
          {
            component: "stack",
            props: { direction: "row", gap: "2", wrap: true },
            children: [
              { component: "button", children: ["Change photo"] },
              { component: "button", props: { variant: "ghost" }, children: ["Remove"] },
            ],
          },
        ],
      },
    },
    {
      id: "form",
      title: "Search form",
      tree: {
        component: "stack",
        props: {
          as: "form",
          action: "/search",
          method: "get",
          direction: "row",
          gap: "2",
          "aria-label": "Search",
        },
        children: [
          {
            component: "button",
            props: { type: "submit" },
            children: [{ component: "icon", props: { name: "search" } }, "Search"],
          },
        ],
      },
    },
    {
      id: "nav",
      title: "Navigation links",
      tree: {
        component: "stack",
        props: { as: "nav", direction: "row", gap: "4", wrap: true, "aria-label": "Main" },
        children: [
          { component: "link", props: { href: "/", underline: "hover" }, children: ["Home"] },
          {
            component: "link",
            props: { href: "/projects", underline: "hover" },
            children: ["Projects"],
          },
          {
            component: "link",
            props: { href: "/settings", underline: "hover" },
            children: ["Settings"],
          },
        ],
      },
    },
  ],
  lint: [
    {
      id: "stack/form-action",
      level: "error",
      message: 'as="form" needs action.',
    },
    {
      id: "stack/landmark-name",
      level: "warning",
      message: "A nav or form stack should have aria-label when the page has more than one.",
    },
  ],
});
