import type { ICON_NAMES } from "@design-bedrock/specs";
import { type Attrs, h, SVG_NS, type VNode } from "./vnode.ts";

export type IconName = (typeof ICON_NAMES)[number];

type Shape = readonly [tag: "path" | "circle" | "rect", attrs: Attrs];
const p = (d: string): Shape => ["path", { d }];
const c = (cx: number, cy: number, r: number): Shape => [
  "circle",
  { cx: String(cx), cy: String(cy), r: String(r) },
];

/** Line drawings on a 24 px grid, stroked with the current color. */
export const ICONS: Record<IconName, readonly Shape[]> = {
  "alert-circle": [c(12, 12, 9), p("M12 7.5v5"), p("M12 16.5h.01")],
  "alert-triangle": [
    p("M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"),
    p("M12 9.5v4"),
    p("M12 17h.01"),
  ],
  "arrow-left": [p("M19 12H5"), p("m11 6-6 6 6 6")],
  "arrow-right": [p("M5 12h14"), p("m13 6 6 6-6 6")],
  check: [p("m5 12.5 4.5 4.5L19 7.5")],
  "check-circle": [c(12, 12, 9), p("m8 12.5 3 3 5-6")],
  "chevron-down": [p("m6 9 6 6 6-6")],
  "chevron-left": [p("m15 6-6 6 6 6")],
  "chevron-right": [p("m9 6 6 6-6 6")],
  "chevron-up": [p("m6 15 6-6 6 6")],
  copy: [
    ["rect", { x: "9", y: "9", width: "12", height: "12", rx: "2" }],
    p("M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"),
  ],
  dots: [c(5, 12, 1), c(12, 12, 1), c(19, 12, 1)],
  edit: [p("M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"), p("m13.5 6.5 4 4")],
  "external-link": [
    p("M14 4h6v6"),
    p("M20 4 10 14"),
    p("M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"),
  ],
  eye: [p("M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"), c(12, 12, 3)],
  "eye-off": [
    p("M10.6 5.1A9.6 9.6 0 0 1 12 5c6 0 9.5 7 9.5 7a16 16 0 0 1-2.3 3.2"),
    p("M6.6 6.6A15.6 15.6 0 0 0 2.5 12S6 19 12 19a9.4 9.4 0 0 0 5.4-1.6"),
    p("M9.9 9.9a3 3 0 0 0 4.2 4.2"),
    p("m3 3 18 18"),
  ],
  info: [c(12, 12, 9), p("M12 11v5.5"), p("M12 7.5h.01")],
  mail: [
    ["rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }],
    p("m3.5 6.5 8.5 6.5 8.5-6.5"),
  ],
  menu: [p("M4 6h16"), p("M4 12h16"), p("M4 18h16")],
  minus: [p("M5 12h14")],
  plus: [p("M12 5v14"), p("M5 12h14")],
  search: [c(11, 11, 6.5), p("m16 16 4.5 4.5")],
  trash: [
    p("M4 7h16"),
    p("M10 11v6"),
    p("M14 11v6"),
    p("M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"),
    p("M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"),
  ],
  user: [c(12, 8, 4), p("M4.5 20.5a7.5 7.5 0 0 1 15 0")],
  x: [p("M6 6l12 12"), p("M18 6 6 18")],
};

/** Icons that point somewhere, mirrored in right-to-left text. */
const DIRECTIONAL = new Set<IconName>([
  "arrow-left",
  "arrow-right",
  "chevron-left",
  "chevron-right",
]);

export interface IconOptions {
  name: IconName;
  label?: string | null;
  id?: string;
}

export function renderIcon(options: IconOptions): VNode {
  const shapes = ICONS[options.name];
  if (!shapes) throw new Error(`Unknown icon ${JSON.stringify(options.name)}`);
  const attrs: Attrs = { class: "bd-icon", viewBox: "0 0 24 24" };
  if (options.id) attrs.id = options.id;
  if (options.label) {
    attrs.role = "img";
    attrs["aria-label"] = options.label;
  } else {
    attrs["aria-hidden"] = "true";
  }
  attrs.focusable = "false";
  if (DIRECTIONAL.has(options.name)) attrs["data-bd-flip"] = "";
  return h(
    "svg",
    attrs,
    shapes.map(([tag, shape]) => h(tag, { ...shape })),
  );
}

export { SVG_NS };
