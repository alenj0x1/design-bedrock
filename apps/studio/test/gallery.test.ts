import { type ComponentSpec, getSpec, parseNode, SPECS } from "@design-bedrock/specs";
import { describe, expect, it } from "vitest";
import {
  COMPONENT_WORDS,
  componentTitle,
  textDefaults,
  textsOf,
  translateTree,
} from "../src/i18n/components.ts";
import { CATEGORIES, gallery } from "../src/preview/gallery.ts";

const byName = new Map(SPECS.map((spec) => [spec.name, spec]));
const groups = gallery(SPECS);
const entries = groups.flatMap((group) => group.entries);

describe("the gallery", () => {
  it("shows every spec once, grouped by category in a fixed order", () => {
    expect(entries.map((entry) => entry.spec.name).sort()).toEqual(
      SPECS.map((spec) => spec.name).sort(),
    );
    const order = groups.map((group) => CATEGORIES.indexOf(group.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("builds a button matrix of every variant and tone by every state", () => {
    const button = entries.find((entry) => entry.spec.name === "button");
    const matrix = button?.matrix;
    expect(matrix?.rows).toHaveLength(12);
    expect(matrix?.rows[1]?.values).toEqual({ variant: "solid", tone: "accent" });
    expect(matrix?.columns.map((c) => c.state)).toEqual([
      null,
      "hover",
      "active",
      "focus-visible",
      "disabled",
      "loading",
      "pressed",
    ]);
    expect(matrix?.columns[1]).toEqual({ state: "hover", force: "hover" });
    expect(matrix?.columns[4]).toEqual({ state: "disabled", option: "disabled" });
  });

  it("only puts valid documents in the cells", () => {
    for (const { matrix, spec } of entries) {
      for (const row of matrix?.cells ?? [])
        for (const cell of row) {
          if (cell) expect(() => parseNode(cell, spec.name, byName)).not.toThrow();
        }
    }
  });

  it("leaves out examples the matrix already shows, and keeps the rest", () => {
    const button = entries.find((entry) => entry.spec.name === "button");
    expect(button?.examples.map((example) => example.id)).toEqual([
      "icon-only",
      "with-icon",
      "disabled-focusable",
      "toggle",
      "link",
      "small",
    ]);
    const icon = entries.find((entry) => entry.spec.name === "icon");
    expect(icon?.matrix).toBeNull();
    expect(icon?.examples).toHaveLength(getSpec("icon")?.examples.length ?? -1);
  });
});

describe.each(Object.entries(COMPONENT_WORDS))("component words in %s", (lang, words) => {
  it.each(SPECS.map((spec) => [spec.name, spec] as const))(
    "names %s and its examples",
    (_, spec) => {
      // English names come from the spec itself; other languages name everything.
      if (lang !== "en") {
        const own = words.components[spec.name];
        expect(own?.title, spec.name).toBeTruthy();
        for (const example of spec.examples) {
          expect(own?.examples[example.id], `${spec.name}/${example.id}`).toBeTruthy();
        }
      }
      for (const state of spec.states) {
        expect(words.states[state.name], `${spec.name} state ${state.name}`).toBeTruthy();
      }
      for (const key of ["variant", "tone"]) {
        for (const value of spec.options[key]?.values ?? []) {
          expect(words.values[value], `${spec.name} ${key} ${value}`).toBeTruthy();
        }
      }
      if (lang === "en") expect(componentTitle(spec, words)).toBe(spec.title);
    },
  );

  it("names every category and the default state", () => {
    for (const category of CATEGORIES) expect(words.categories[category]).toBeTruthy();
    expect(words.states.default).toBeTruthy();
  });

  it("translates the text of every example", () => {
    if (lang === "en") return;
    for (const spec of SPECS as readonly ComponentSpec[])
      for (const example of spec.examples)
        for (const text of textsOf(example.tree, byName)) {
          expect(words.text[text], `${spec.name}/${example.id}: ${text}`).toBeTruthy();
        }
    for (const spec of SPECS as readonly ComponentSpec[])
      for (const [key, text] of textDefaults(spec)) {
        expect(words.text[text], `${spec.name}.${key} default: ${text}`).toBeTruthy();
      }
  });
});

describe("translateTree", () => {
  it("translates text and readable props, and keeps everything else", () => {
    const tree = {
      component: "button",
      props: { variant: "ghost", "aria-label": "Close", id: "Close" },
      children: [{ component: "icon", props: { name: "x" } }, "Cancel"],
    } as const;
    expect(translateTree(tree, byName, COMPONENT_WORDS.es)).toEqual({
      component: "button",
      // The loading label is written out too, in Spanish.
      props: { variant: "ghost", "aria-label": "Cerrar", id: "Close", loadingLabel: "Cargando" },
      children: [{ component: "icon", props: { name: "x" } }, "Cancelar"],
    });
    expect(translateTree(tree, byName, COMPONENT_WORDS.en)).toEqual(tree);
  });
});
