import { defineSpec } from "../types.ts";

export const breadcrumbs = defineSpec({
  specVersion: 1,
  name: "breadcrumbs",
  title: "Breadcrumbs",
  status: "experimental",
  since: "0.2.0",
  category: "navigation",
  summary: "Shows where a page sits in the site, with links to the pages above it.",
  description:
    "Use breadcrumbs on pages two or more levels deep. Each child is a link to a parent page, in order; the last child is the current page: a link or plain text, marked aria-current=page. Not a replacement for the main navigation.",
  references: [
    {
      title: "WAI-ARIA APG: Breadcrumb pattern",
      url: "https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/",
    },
  ],
  implementation: { vanilla: "css", native: ["nav", "ol", "li", "a"] },
  anatomy: [
    {
      part: "root",
      element: "nav",
      description: "A navigation landmark named by label.",
    },
    { part: "list", element: "ol", description: "The ordered list of pages." },
    { part: "item", element: "li", description: "One page: a link, or text for the current one." },
    {
      part: "separator",
      element: "::before",
      description:
        "A chevron drawn by CSS before every item but the first; it points the other way in right-to-left text and is not read.",
    },
    {
      part: "current",
      element: "span",
      when: "the last child is text",
      description: "The current page as text, with aria-current=page.",
    },
  ],
  content: { children: ["component:link", "text"] },
  options: {
    label: {
      type: "string",
      default: "Breadcrumb",
      maxLength: 80,
      i18n: true,
      reflect: { attribute: "aria-label" },
      description: "Names the navigation landmark.",
    },
  },
  passthrough: ["id"],
  states: [
    {
      name: "current",
      expose: { aria: { "aria-current": "page" } },
      description: "The last item: the page being shown, in the text color.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "navigation (nav), with a list",
    name: "From label: Breadcrumb by default.",
    notes: [
      "The last item has aria-current=page.",
      "Separators are drawn by CSS with no content, so screen readers skip them.",
    ],
  },
  tokens: [
    {
      name: "separator",
      type: "color",
      fallback: "color.text.muted",
      description: "Color of the chevrons.",
    },
    {
      name: "gap",
      type: "dimension",
      fallback: "space.2",
      description: "Space on each side of a chevron.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "default",
      title: "Current page as text",
      tree: {
        component: "breadcrumbs",
        children: [
          { component: "link", props: { href: "/", underline: "hover" }, children: ["Home"] },
          {
            component: "link",
            props: { href: "/projects", underline: "hover" },
            children: ["Projects"],
          },
          "Design system",
        ],
      },
    },
    {
      id: "current-link",
      title: "Current page as a link",
      tree: {
        component: "breadcrumbs",
        children: [
          { component: "link", props: { href: "/" }, children: ["Home"] },
          { component: "link", props: { href: "/docs" }, children: ["Docs"] },
          { component: "link", props: { href: "/docs/tokens" }, children: ["Tokens"] },
        ],
      },
    },
    {
      id: "translated",
      title: "Translated label",
      tree: {
        component: "breadcrumbs",
        props: { label: "Ruta de navegación" },
        children: [
          { component: "link", props: { href: "/" }, children: ["Inicio"] },
          { component: "link", props: { href: "/ajustes" }, children: ["Ajustes"] },
          "Facturación",
        ],
      },
    },
    {
      id: "long",
      title: "Long names wrap",
      tree: {
        component: "breadcrumbs",
        children: [
          { component: "link", props: { href: "/" }, children: ["Home"] },
          {
            component: "link",
            props: { href: "/teams/platform" },
            children: ["Platform and infrastructure team"],
          },
          {
            component: "link",
            props: { href: "/teams/platform/runbooks" },
            children: ["Runbooks"],
          },
          "Recovering a database from the nightly snapshot",
        ],
      },
    },
  ],
  lint: [
    {
      id: "breadcrumbs/text-last",
      level: "error",
      message: "Only the last item may be text: the others link to their pages.",
    },
  ],
});
