import { defineSpec } from "../types.ts";

export const kbd = defineSpec({
  specVersion: 1,
  name: "kbd",
  title: "Keyboard key",
  status: "experimental",
  since: "0.2.0",
  category: "display",
  summary: "A key or a shortcut to press: Esc, Ctrl + K.",
  description:
    "Use it to show keys in text, menus and tooltips. Write a shortcut as one key holding a key for each part (Ctrl, K), as HTML nests <kbd>. Name keys the way the person's keyboard does, and give Mac and other systems their own words when they differ.",
  references: [
    {
      title: "HTML Standard: the kbd element",
      url: "https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-kbd-element",
    },
  ],
  implementation: { vanilla: "css", native: ["kbd"] },
  anatomy: [
    {
      part: "root",
      element: "kbd",
      description:
        "A key in the mono font with a thin border. A key that holds keys draws no border of its own.",
    },
  ],
  content: { children: ["text", "component:kbd"] },
  options: {},
  passthrough: ["id", "title"],
  states: [],
  events: [],
  keyboard: [],
  aria: {
    role: "none (text)",
    name: "Not needed: the key is read as text.",
    notes: [
      "Screen readers read symbols such as ⌘ or ⇧ poorly or not at all: write Cmd and Shift, or add title.",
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
      fallback: "color.bg.subtle",
      description: "Fill of the key.",
    },
  ],
  motion: { transitions: "None.", reducedMotion: "Nothing moves." },
  examples: [
    { id: "key", title: "A key", tree: { component: "kbd", children: ["Esc"] } },
    {
      id: "shortcut",
      title: "A shortcut",
      tree: {
        component: "kbd",
        children: [
          { component: "kbd", children: ["Ctrl"] },
          " + ",
          { component: "kbd", children: ["K"] },
        ],
      },
    },
    {
      id: "symbol",
      title: "A symbol with its name",
      tree: { component: "kbd", props: { title: "Enter" }, children: ["↵"] },
    },
  ],
  lint: [],
});
