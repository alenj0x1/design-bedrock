import { type ComponentNode, type ComponentSpec, SPECS } from "@design-bedrock/specs";
import { renderTree, toDom } from "@design-bedrock/vanilla";
import {
  COMPONENT_WORDS,
  componentTitle,
  exampleTitle,
  translateTree,
  type WordsLang,
} from "../i18n/components.ts";
import type { Entry, Group, Matrix } from "./gallery.ts";

// The gallery as DOM, built with the vanilla renderer: text is always text, never HTML.

const SPEC_MAP = new Map(SPECS.map((spec) => [spec.name, spec]));

export function galleryView(groups: readonly Group[], lang: WordsLang, doc: Document): Node[] {
  const words = COMPONENT_WORDS[lang];

  function el(tag: string, className: string, ...children: (Node | string)[]): HTMLElement {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    element.append(...children);
    return element;
  }

  const OVERLAYS = new Set(["dialog", "popover", "menu", "tooltip"]);

  function sanitizeNode(node: ComponentNode, stripOpen: boolean): ComponentNode {
    const props = { ...node.props };
    if (stripOpen && OVERLAYS.has(node.component)) delete props.open;
    const children = node.children?.map((child) =>
      typeof child === "string" ? child : sanitizeNode(child, stripOpen),
    );
    return {
      component: node.component,
      ...(Object.keys(props).length > 0 ? { props } : {}),
      ...(children ? { children } : {}),
    };
  }

  function component(node: ComponentNode, force?: string): Node {
    const dom = toDom(renderTree(translateTree(sanitizeNode(node, true), SPEC_MAP, words)), doc);
    if (force && dom.nodeType === 1) (dom as Element).setAttribute("data-bd-preview-state", force);
    return dom;
  }

  function sampleContent(spec: ComponentSpec, exampleId: string, node: ComponentNode): Node[] {
    if (node.component === "dialog" && typeof node.props?.id === "string") {
      const trigger = toDom(
        renderTree({
          component: "button",
          props: { commandfor: node.props.id, command: "show-modal" },
          children: [exampleTitle(spec, exampleId, words)],
        }),
        doc,
      );
      return [trigger, component(node)];
    }
    return [component(node)];
  }

  function matrixView(matrix: Matrix): HTMLElement {
    const named = matrix.rows.length > 1;
    const single = matrix.columns.length === 1 ? " pv-matrix-single" : "";
    const grid = el("div", `${named ? "pv-matrix" : "pv-matrix pv-matrix-plain"}${single}`);
    grid.style.setProperty("--pv-cols", String(matrix.columns.length));
    // A table of looks, not controls: forced states would mislead keyboard and screen readers.
    grid.setAttribute("inert", "");
    // A single column of the default look needs no heading.
    const headed = matrix.columns.length > 1 || matrix.columns[0]?.state !== null;
    if (named && headed) grid.append(el("span", ""));
    for (const column of headed ? matrix.columns : []) {
      const state = column.state ?? "default";
      const label =
        "value" in column
          ? (words.values[column.value] ?? column.value)
          : (words.states[state] ?? state);
      grid.append(el("span", "pv-colhead", label));
    }
    matrix.rows.forEach((row, r) => {
      if (named) {
        const label = Object.values(row.values)
          .map((value) => words.values[value] ?? value)
          .join(" · ");
        grid.append(el("span", "pv-rowhead", label));
      }
      matrix.columns.forEach((column, c) => {
        const node = matrix.cells[r]?.[c];
        const force = "force" in column ? column.force : undefined;
        grid.append(el("div", "pv-cell", ...(node ? [component(node, force)] : [])));
      });
    });
    return el("div", "pv-matrix-wrap", grid);
  }

  function card(entry: Entry): HTMLElement {
    const { spec, matrix, examples } = entry;
    const id = `pv-${spec.name}`;
    const heading = el("h3", "pv-name", componentTitle(spec, words));
    heading.id = id;
    const section = el("section", "pv-card", el("div", "pv-card-head", heading));
    section.setAttribute("aria-labelledby", id);
    section.dataset.component = spec.name;
    if (matrix) section.append(matrixView(matrix));
    if (matrix && examples.length > 0) section.append(el("div", "pv-divider"));
    if (examples.length > 0) {
      section.append(
        el(
          "div",
          "pv-examples",
          ...examples.map((example) =>
            el(
              "div",
              "pv-example",
              el("span", "pv-caption", exampleTitle(spec, example.id, words)),
              el("div", "pv-sample", ...sampleContent(spec, example.id, example.tree)),
            ),
          ),
        ),
      );
    }
    return section;
  }

  return groups.map((group) => {
    const id = `pv-group-${group.category}`;
    const heading = el("h2", "pv-category", words.categories[group.category]);
    heading.id = id;
    const section = el("section", "pv-group", heading, ...group.entries.map(card));
    section.setAttribute("aria-labelledby", id);
    return section;
  });
}
