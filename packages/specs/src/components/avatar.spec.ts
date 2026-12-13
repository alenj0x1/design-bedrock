import { defineSpec } from "../types.ts";

export const avatar = defineSpec({
  specVersion: 1,
  name: "avatar",
  title: "Avatar",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "A person or a team as a photo, or as their initials when there is none.",
  description:
    "Use an avatar next to a name, in comments, menus and lists of people. Without a photo, or when it fails to load, it shows up to two initials taken from the name. When the name is written next to it, make it decorative so it is not read twice.",
  references: [
    {
      title: "WAI: Images tutorial, functional and decorative images",
      url: "https://www.w3.org/WAI/tutorials/images/",
    },
    {
      title: "ECMA-402: Intl.Segmenter",
      url: "https://tc39.es/ecma402/#segmenter-objects",
    },
  ],
  implementation: { vanilla: "css", native: ["img", "span"] },
  anatomy: [
    {
      part: "root",
      element: "span",
      description: "A square or round box with the neutral soft fill.",
    },
    {
      part: "image",
      element: "img",
      when: "src",
      description:
        "The photo, covering the box, with the name as its alt text. Loaded lazily, when it comes near the screen; hidden when it fails to load.",
    },
    {
      part: "initials",
      element: "span",
      role: "img",
      description:
        "Up to two initials in neutral.text, named by the full name. Hidden while the image is shown.",
    },
  ],
  content: { children: [] },
  options: {
    name: {
      type: "string",
      default: null,
      required: true,
      maxLength: 120,
      reflect: null,
      description:
        "The person's or team's name: the accessible name and the source of the initials (first letters of up to two words).",
    },
    src: {
      type: "url",
      default: null,
      maxLength: 2000,
      reflect: { attribute: "src" },
      description:
        "Photo URL: http, https or relative. Any other scheme is ignored and the initials show.",
    },
    size: {
      type: "enum",
      values: ["sm", "md", "lg"],
      default: null,
      reflect: { attribute: "data-bd-size" },
      description:
        "Width and height, the control height of the step. When not set it follows the nearest data-bd-size scope, md at the top.",
    },
    shape: {
      type: "enum",
      values: ["circle", "square"],
      default: "circle",
      reflect: { attribute: "data-bd-shape" },
      description: "Circle for people, square with rounded corners for teams and projects.",
    },
    decorative: {
      type: "boolean",
      default: false,
      reflect: null,
      description:
        "Hidden from screen readers, for an avatar next to the same name in text. The image gets an empty alt.",
    },
    locale: {
      type: "string",
      default: null,
      maxLength: 35,
      reflect: null,
      description:
        "BCP 47 language tag used to uppercase the initials (i becomes İ in Turkish). null: the runtime's default.",
    },
  },
  passthrough: ["id", "title"],
  states: [
    {
      name: "image-failed",
      expose: { attribute: "hidden" },
      description: "The image did not load: it is hidden and the initials show instead.",
    },
  ],
  events: [],
  keyboard: [],
  aria: {
    role: "img, on the image or on the initials",
    name: "The name: alt of the image, aria-label of the initials.",
    notes: [
      "Only one of the image and the initials is visible, and only that one is read.",
      "Decorative avatars are aria-hidden: the name next to them is enough.",
      "The image loads from another site when src is absolute: mind privacy, and prefer your own host.",
    ],
  },
  tokens: [
    {
      name: "bg",
      type: "color",
      fallback: "color.neutral.soft",
      description: "Fill behind the initials.",
    },
    {
      name: "fg",
      type: "color",
      fallback: "color.neutral.text",
      description: "Color of the initials: 4.5:1 on the fill.",
    },
    {
      name: "square-radius",
      type: "dimension",
      fallback: "radius.md",
      description: "Corner radius of square avatars.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    {
      id: "initials",
      title: "Initials",
      tree: { component: "avatar", props: { name: "Ada Lovelace", locale: "en" } },
    },
    {
      id: "accented",
      title: "Accented name",
      tree: { component: "avatar", props: { name: "Íñigo Álvarez", locale: "es" } },
    },
    {
      id: "image",
      title: "Photo",
      tree: {
        component: "avatar",
        props: { name: "Grace Hopper", src: "/avatars/grace.jpg", locale: "en" },
      },
    },
    {
      id: "square",
      title: "Team",
      tree: {
        component: "avatar",
        props: { name: "design team", shape: "square", locale: "en" },
      },
    },
    {
      id: "small",
      title: "Small",
      tree: { component: "avatar", props: { name: "Alan Turing", size: "sm", locale: "en" } },
    },
    {
      id: "large",
      title: "Large",
      tree: { component: "avatar", props: { name: "Katherine Johnson", size: "lg", locale: "en" } },
    },
    {
      id: "decorative",
      title: "Decorative, next to the name",
      tree: {
        component: "avatar",
        props: { name: "Margaret Hamilton", decorative: true, locale: "en" },
      },
    },
  ],
  lint: [
    {
      id: "avatar/decorative-next-to-name",
      level: "warning",
      message: "An avatar next to the same name in text should be decorative.",
    },
  ],
});
