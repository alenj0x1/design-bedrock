import { defineSpec } from "../types.ts";
import { SPACE_STEPS } from "./stack.spec.ts";

export const grid = defineSpec({
  specVersion: 1,
  name: "grid",
  title: "Grid",
  status: "experimental",
  since: "0.2.0",
  category: "structure",
  summary: "Lays out its children in columns of equal width.",
  description:
    "Use a grid for collections of the same kind of thing, such as cards. By default it fits as many columns as the width allows, each at least minColumnWidth, so it goes to one column on a phone without media queries. columns caps the number: the grid shows that many while each stays at least minColumnWidth, and fewer when the grid is narrower.",
  references: [
    { title: "CSS Grid Layout", url: "https://www.w3.org/TR/css-grid-1/" },
    {
      title: "MDN: auto-fit and minmax()",
      url: "https://developer.mozilla.org/en-US/docs/Web/CSS/repeat",
    },
  ],
  implementation: { vanilla: "css", native: ["div", "section"] },
  anatomy: [
    {
      part: "root",
      element: ["div", "section"],
      description: "A grid container. Its children may shrink below their content width.",
    },
  ],
  content: { children: ["component:*"] },
  options: {
    as: {
      type: "enum",
      values: ["div", "section"],
      default: "div",
      reflect: { element: true },
      description: "The element, for the meaning of the region.",
    },
    columns: {
      type: "number",
      default: null,
      min: 1,
      max: 12,
      step: 1,
      reflect: { attribute: "data-bd-columns" },
      description:
        "The most columns, all of equal width. A narrow grid shows fewer, so none gets narrower than minColumnWidth (one column on a phone). When not set, as many as fit.",
    },
    minColumnWidth: {
      type: "enum",
      values: ["xs", "sm", "md", "lg", "xl"],
      default: "md",
      reflect: { attribute: "data-bd-min-column-width" },
      description:
        "The narrowest a column gets before the grid drops one; never wider than the grid.",
      valueDescriptions: {
        xs: "8rem: small tiles.",
        sm: "12rem.",
        md: "16rem: cards.",
        lg: "20rem.",
        xl: "24rem: wide cards.",
      },
    },
    gap: {
      type: "enum",
      values: SPACE_STEPS,
      default: "4",
      reflect: { attribute: "data-bd-gap" },
      description: "Space between rows and columns: a step of the space scale.",
    },
    align: {
      type: "enum",
      values: ["stretch", "start", "center", "end"],
      default: "stretch",
      reflect: { attribute: "data-bd-align" },
      description: "Where children sit in the height of their row; stretch makes rows even.",
    },
  },
  passthrough: ["id", "aria-label", "aria-labelledby"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (div), or region (section with a name)",
    name: "aria-label or aria-labelledby on a section.",
    notes: ["The visual order is the source order: never reorder with CSS."],
  },
  tokens: [],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "auto",
      title: "As many columns as fit",
      tree: {
        component: "grid",
        children: [
          {
            component: "card",
            props: { title: "Web" },
            children: [{ component: "text", children: ["3 deploys today."] }],
          },
          {
            component: "card",
            props: { title: "API" },
            children: [{ component: "text", children: ["Healthy."] }],
          },
          {
            component: "card",
            props: { title: "Worker" },
            children: [{ component: "text", children: ["Paused."] }],
          },
        ],
      },
    },
    {
      id: "columns",
      title: "Up to three columns",
      tree: {
        component: "grid",
        props: { columns: 3, minColumnWidth: "xs", gap: "3" },
        children: [
          { component: "text", children: ["Plan"] },
          { component: "text", children: ["Seats"] },
          { component: "text", children: ["Renews"] },
        ],
      },
    },
    {
      id: "small-tiles",
      title: "Small tiles",
      tree: {
        component: "grid",
        props: { minColumnWidth: "xs", gap: "2" },
        children: [
          {
            component: "card",
            children: [{ component: "text", props: { size: "sm" }, children: ["Mon"] }],
          },
          {
            component: "card",
            children: [{ component: "text", props: { size: "sm" }, children: ["Tue"] }],
          },
          {
            component: "card",
            children: [{ component: "text", props: { size: "sm" }, children: ["Wed"] }],
          },
          {
            component: "card",
            children: [{ component: "text", props: { size: "sm" }, children: ["Thu"] }],
          },
        ],
      },
    },
    {
      id: "two-columns",
      title: "Two columns, aligned to the top",
      tree: {
        component: "grid",
        props: { columns: 2, align: "start", gap: "6" },
        children: [
          {
            component: "stack",
            props: { gap: "2" },
            children: [
              { component: "heading", props: { level: 3, size: "lg" }, children: ["Billing"] },
              {
                component: "text",
                props: { tone: "secondary" },
                children: ["Invoices go to the owner."],
              },
            ],
          },
          {
            component: "card",
            children: [{ component: "text", children: ["Paid monthly by card."] }],
          },
        ],
      },
    },
  ],
  lint: [
    {
      id: "grid/content-not-layout",
      level: "warning",
      message: "A grid of mixed content: use stack for a single column of sections.",
    },
  ],
});
