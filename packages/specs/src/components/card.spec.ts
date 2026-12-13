import { defineSpec } from "../types.ts";

export const card = defineSpec({
  specVersion: 1,
  name: "card",
  title: "Card",
  status: "experimental",
  since: "0.2.0",
  category: "structure",
  summary: "A bordered surface that groups content about one thing.",
  description:
    "Use a card to group what belongs together on a page: a summary, a form section, an item in a grid. Flat, with a thin border and no shadow. Do not nest cards; inside one, use stack and divider.",
  references: [
    {
      title: "HTML Standard: the article element",
      url: "https://html.spec.whatwg.org/multipage/sections.html#the-article-element",
    },
  ],
  implementation: { vanilla: "css", native: ["div", "section", "article"] },
  anatomy: [
    { part: "root", element: ["div", "section", "article"], description: "The surface." },
    {
      part: "header",
      element: "div",
      when: "title",
      description: "The top row, with the title.",
    },
    {
      part: "title",
      element: ["h2", "h3", "h4", "h5", "h6"],
      when: "title",
      description: "The title, a heading of titleLevel.",
    },
    {
      part: "body",
      element: "div",
      description: "The content, as a column with space between its children.",
    },
    {
      part: "footer",
      element: "div",
      when: "footer (adapters only)",
      description:
        "Actions at the bottom, in a row that wraps. Documents put actions as the last child instead.",
    },
  ],
  content: { children: ["component:*"] },
  options: {
    as: {
      type: "enum",
      values: ["div", "section", "article"],
      default: "div",
      reflect: { element: true },
      description: "The element of the surface.",
      valueDescriptions: {
        div: "No meaning of its own: most cards.",
        section: "A section of the page with its title.",
        article: "Content that stands on its own, such as a post in a feed.",
      },
    },
    title: {
      type: "string",
      default: null,
      maxLength: 120,
      i18n: true,
      reflect: null,
      description: "The title in the header. Leave it out when the content says what it is.",
    },
    titleLevel: {
      type: "number",
      default: 3,
      min: 2,
      max: 6,
      step: 1,
      reflect: null,
      description: "The heading level of the title, to fit the outline of the page.",
    },
  },
  passthrough: ["id", "aria-label", "aria-labelledby"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (div), region (section with a name) or article",
    name: "None by default; aria-label or aria-labelledby make a section a region landmark.",
    notes: ["The title is a real heading, so the card shows in the outline of the page."],
  },
  tokens: [
    {
      name: "bg",
      type: "color",
      fallback: "color.bg.surface",
      description: "Fill of the surface.",
    },
    {
      name: "border",
      type: "color",
      fallback: "color.border.default",
      description: "The thin outline.",
    },
    {
      name: "border-width",
      type: "dimension",
      fallback: "border-width.thin",
      description: "Width of the outline.",
    },
    { name: "radius", type: "dimension", fallback: "surface.radius", description: "Corners." },
    {
      name: "padding",
      type: "dimension",
      fallback: "surface.padding",
      description: "Space inside the outline.",
    },
    {
      name: "gap",
      type: "dimension",
      fallback: "space.3",
      description: "Space between the header, the children of the body and the footer.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "default",
      title: "Content only",
      tree: {
        component: "card",
        children: [
          { component: "text", children: ["Your trial ends in 12 days."] },
          {
            component: "link",
            props: { href: "/billing", underline: "hover" },
            children: ["Choose a plan"],
          },
        ],
      },
    },
    {
      id: "title",
      title: "With a title",
      tree: {
        component: "card",
        props: { title: "Storage", as: "section" },
        children: [
          {
            component: "text",
            props: { tone: "secondary" },
            children: ["12.4 GB of 20 GB used."],
          },
        ],
      },
    },
    {
      id: "actions",
      title: "With actions",
      tree: {
        component: "card",
        props: { title: "Delete project", titleLevel: 2 },
        children: [
          {
            component: "text",
            children: ["The project, its deploys and its logs are removed for good."],
          },
          {
            component: "stack",
            props: { direction: "row", justify: "end", gap: "2", wrap: true },
            children: [
              { component: "button", children: ["Cancel"] },
              {
                component: "button",
                props: { variant: "solid", tone: "danger" },
                children: ["Delete project"],
              },
            ],
          },
        ],
      },
    },
    {
      id: "article",
      title: "An article in a feed",
      tree: {
        component: "card",
        props: { as: "article" },
        children: [
          { component: "heading", props: { level: 3, size: "lg" }, children: ["Release 0.2"] },
          {
            component: "text",
            props: { tone: "secondary", size: "sm" },
            children: ["Navigation, layout and text components."],
          },
        ],
      },
    },
  ],
  lint: [
    { id: "card/no-nesting", level: "warning", message: "A card inside a card: use a stack." },
    {
      id: "card/section-title",
      level: "warning",
      message: "A section card needs a title or a heading inside.",
    },
  ],
});
