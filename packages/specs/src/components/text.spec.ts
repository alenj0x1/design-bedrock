import { defineSpec } from "../types.ts";

export const text = defineSpec({
  specVersion: 1,
  name: "text",
  title: "Text",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "A paragraph or a run of text, with a size, a tone and a weight.",
  description:
    "Use text for paragraphs, descriptions and short notes. Tone says what the text is (secondary for descriptions, muted for hints, danger and success for results), never decoration. Default text reaches 7:1 on every background; the other tones reach 4.5:1.",
  references: [
    {
      title: "WCAG 2.2: 1.4.3 Contrast (Minimum)",
      url: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",
    },
  ],
  implementation: { vanilla: "css", native: ["p", "span", "small", "strong"] },
  anatomy: [
    {
      part: "root",
      element: ["p", "span", "small", "strong"],
      description: "A paragraph, or an inline element inside one.",
    },
  ],
  content: { children: ["text", "component:link", "component:icon"] },
  options: {
    as: {
      type: "enum",
      values: ["p", "span", "small", "strong"],
      default: "p",
      reflect: { element: true },
      description: "The element.",
      valueDescriptions: {
        p: "A paragraph.",
        span: "A run of text with no meaning of its own.",
        small: "Side comments, such as fine print.",
        strong: "Text of strong importance; bold by default.",
      },
    },
    size: {
      type: "enum",
      values: ["xs", "sm", "md", "lg"],
      default: "md",
      reflect: { attribute: "data-bd-size" },
      description: "Text size from font.size.",
    },
    tone: {
      type: "enum",
      values: ["default", "secondary", "muted", "danger", "success"],
      default: "default",
      reflect: { attribute: "data-bd-tone" },
      description: "Color role of the text.",
      valueDescriptions: {
        default: "Body text.",
        secondary: "Descriptions next to a title.",
        muted: "Hints and metadata.",
        danger: "Errors.",
        success: "Results that went well.",
      },
    },
    weight: {
      type: "enum",
      values: ["regular", "medium", "semibold", "bold"],
      default: null,
      reflect: { attribute: "data-bd-weight" },
      description: "Font weight. When not set: regular, or semibold for strong.",
    },
  },
  passthrough: ["id"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "paragraph, or none for inline elements",
    name: "None.",
    notes: ["Danger and success text also say so in words, not only with color."],
  },
  tokens: [
    {
      name: "line-height",
      type: "number",
      fallback: "font.line-height.normal",
      description: "Line height of the text.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "paragraph",
      title: "Paragraph",
      tree: {
        component: "text",
        children: ["Tokens hold every decision of the theme: color, space, type and motion."],
      },
    },
    {
      id: "secondary",
      title: "Description",
      tree: {
        component: "text",
        props: { tone: "secondary", size: "sm" },
        children: ["Shown under the title of a setting."],
      },
    },
    {
      id: "muted",
      title: "Hint",
      tree: {
        component: "text",
        props: { as: "small", tone: "muted", size: "xs" },
        children: ["Updated 5 minutes ago"],
      },
    },
    {
      id: "danger",
      title: "Error",
      tree: {
        component: "text",
        props: { tone: "danger" },
        children: [
          { component: "icon", props: { name: "alert-circle" } },
          "The file is larger than 10 MB.",
        ],
      },
    },
    {
      id: "success",
      title: "Result",
      tree: {
        component: "text",
        props: { tone: "success", weight: "medium" },
        children: [{ component: "icon", props: { name: "check" } }, "Saved"],
      },
    },
    {
      id: "with-link",
      title: "With a link",
      tree: {
        component: "text",
        props: { size: "lg" },
        children: [
          "Read the ",
          { component: "link", props: { href: "/docs/tokens" }, children: ["token reference"] },
          " before you change a theme.",
        ],
      },
    },
    {
      id: "strong",
      title: "Strong",
      tree: { component: "text", props: { as: "strong" }, children: ["This cannot be undone."] },
    },
  ],
  lint: [
    {
      id: "text/color-only",
      level: "warning",
      message:
        "Danger or success text should say so in words or with an icon, not only with color.",
    },
  ],
});
