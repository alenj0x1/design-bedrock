// What the preview shows of each component, worked out from its spec alone, so a new component
// appears with no change here: a matrix of its variants and states, then the examples that the
// matrix does not already show.

import {
  type Category,
  type ComponentNode,
  type ComponentSpec,
  type DocumentNode,
  type ExampleSpec,
  parseNode,
  type StateSpec,
} from "@design-bedrock/specs";

export const CATEGORIES: readonly Category[] = [
  "actions",
  "forms",
  "overlays",
  "navigation",
  "structure",
  "display",
];

/** Options whose values make the rows of a matrix, in this order. */
const ROW_OPTIONS = ["variant", "tone"] as const;

/** Pseudo-classes the preview's copy of the CSS can force, and the word that forces each. */
const FORCEABLE: Record<string, string> = {
  ":hover": "hover",
  ":active": "active",
  ":focus-visible": "focus",
  ":focus-within": "focus",
  ":focus": "focus",
};

type Props = Record<string, string | number | boolean | null>;

/**
 * A column: the default, a forced pseudo-class, a boolean option turned on, or, for a component
 * with variants and tones but no states to force, one tone.
 */
export type Column =
  | { state: null }
  | { state: string; force: string }
  | { state: string; option: string }
  | { state: null; set: Readonly<Record<string, string>>; value: string };

export interface Row {
  /** The option values of the row, such as `{ variant: "solid", tone: "accent" }`. */
  values: Readonly<Record<string, string>>;
}

export interface Matrix {
  rows: readonly Row[];
  columns: readonly Column[];
  /** One cell per row and column; null where the spec does not allow the combination. */
  cells: readonly (readonly (ComponentNode | null)[])[];
}

export interface Entry {
  spec: ComponentSpec;
  matrix: Matrix | null;
  examples: readonly ExampleSpec[];
}

export interface Group {
  category: Category;
  entries: readonly Entry[];
}

/** The specs grouped by category, in the order of CATEGORIES, each with its matrix and examples. */
export function gallery(specs: readonly ComponentSpec[]): Group[] {
  const byName = new Map(specs.map((spec) => [spec.name, spec]));
  return CATEGORIES.map((category) => ({
    category,
    entries: specs.filter((spec) => spec.category === category).map((spec) => entry(spec, byName)),
  })).filter((group) => group.entries.length > 0);
}

// Open/modal overlay states are interactive-only in the preview so overlays do not cover the gallery on load.
const SKIP_MATRIX_OPTIONS = new Set(["open", "modal"]);

function columnOf(spec: ComponentSpec, state: StateSpec): Column | null {
  const force = state.expose.pseudo ? FORCEABLE[state.expose.pseudo] : undefined;
  if (force) return { state: state.name, force };
  const option = spec.options[state.name];
  if (option?.type === "boolean" && !SKIP_MATRIX_OPTIONS.has(state.name)) {
    return { state: state.name, option: state.name };
  }
  return null;
}

export function entry(spec: ComponentSpec, byName: ReadonlyMap<string, ComponentSpec>): Entry {
  const base = spec.examples[0];
  const columns: Column[] = [];
  for (const state of spec.states) {
    const column = columnOf(spec, state);
    // Two pseudo-classes forced by one word, such as :focus and :focus-visible, show once.
    if (
      column &&
      !("force" in column && columns.some((c) => "force" in c && c.force === column.force))
    )
      columns.push(column);
  }
  const enums = ROW_OPTIONS.filter((key) => spec.options[key]?.type === "enum");
  if (!base || (columns.length === 0 && enums.length === 0)) {
    return { spec, matrix: null, examples: spec.examples };
  }
  // Without states, the last option (the tone) makes the columns when there are two.
  const columnOption = columns.length === 0 && enums.length === 2 ? enums[1] : undefined;
  const rowOptions = enums.filter((key) => key !== columnOption);
  const rows = rowOptions.reduce<Row[]>(
    (list, key) =>
      list.flatMap((row) =>
        (spec.options[key]?.values ?? []).map((value) => ({
          values: { ...row.values, [key]: value },
        })),
      ),
    [{ values: {} }],
  );
  const all: Column[] = columnOption
    ? (spec.options[columnOption]?.values ?? []).map((value) => ({
        state: null,
        set: { [columnOption]: value },
        value,
      }))
    : [{ state: null }, ...columns];
  const cells = rows.map((row) =>
    all.map((column) => cell(base.tree, row, column, byName, spec.name)),
  );
  const matrixKeys = new Set<string>([
    ...enums,
    ...columns.flatMap((c) => ("option" in c ? [c.option] : [])),
  ]);
  return {
    spec,
    matrix: { rows, columns: all, cells },
    examples: spec.examples.filter((example) => !covered(example.tree, base.tree, matrixKeys)),
  };
}

function cell(
  base: ComponentNode,
  row: Row,
  column: Column,
  byName: ReadonlyMap<string, ComponentSpec>,
  name: string,
): ComponentNode | null {
  const props: Props = { ...base.props, ...row.values, ...("set" in column ? column.set : {}) };
  if ("option" in column) props[column.option] = true;
  // Each cell gets its own generated id, so labels and descriptions point at their own cell.
  delete props.id;
  const node: ComponentNode = { ...base, props };
  try {
    return parseNode(node, name, byName) as ComponentNode;
  } catch {
    return null;
  }
}

/**
 * An example the matrix already shows: the base example with other row values or states turned
 * on, and only text inside.
 */
function covered(tree: ComponentNode, base: ComponentNode, matrixKeys: ReadonlySet<string>) {
  if ((tree.children ?? []).some((child: DocumentNode) => typeof child !== "string")) return false;
  const props = tree.props ?? {};
  const baseProps = base.props ?? {};
  const keys = new Set([...Object.keys(props), ...Object.keys(baseProps)]);
  for (const key of keys) {
    if (matrixKeys.has(key)) {
      const value = props[key];
      // A state the matrix turns on; a toggle that is off is an example of its own.
      if (value !== undefined && typeof value === "boolean" && value !== true) return false;
      continue;
    }
    if (props[key] !== baseProps[key]) return false;
  }
  return true;
}
