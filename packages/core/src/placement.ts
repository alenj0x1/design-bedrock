import type { PLACEMENTS } from "@design-bedrock/specs";

export type Placement = (typeof PLACEMENTS)[number];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PositionInput {
  /** The trigger, in viewport coordinates (getBoundingClientRect). */
  anchor: Rect;
  floating: { width: number; height: number };
  viewport: { width: number; height: number };
  placement: Placement;
  /** Gap between the anchor and the panel. */
  offset: number;
  dir?: "ltr" | "rtl";
  /** Space kept free at the edges of the viewport. 8 by default. */
  padding?: number;
}

export interface Position {
  x: number;
  y: number;
  /** The placement used: the other side when the requested one had no room. */
  placement: Placement;
}

type Side = "top" | "bottom" | "start" | "end";
type Align = "center" | "start" | "end";

const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", start: "end", end: "start" };

/**
 * Where a panel goes next to its anchor, for browsers without CSS anchor positioning: on the
 * requested side, flipped to the other one when it does not fit and the other has more room,
 * then shifted along the anchor to stay inside the viewport. Coordinates are for position: fixed.
 */
export function computePosition(input: PositionInput): Position {
  const { anchor, floating, viewport, offset, dir = "ltr", padding = 8 } = input;
  const [side, align] = parse(input.placement);
  const room = (s: Side) => roomOn(s, input, dir) - padding;
  const size = side === "top" || side === "bottom" ? floating.height : floating.width;
  const final = size > room(side) && room(OPPOSITE[side]) > room(side) ? OPPOSITE[side] : side;

  let x: number;
  let y: number;
  if (final === "top" || final === "bottom") {
    y = final === "top" ? anchor.y - offset - floating.height : anchor.y + anchor.height + offset;
    x = alignOn(anchor.x, anchor.width, floating.width, align, dir === "rtl");
    x = clamp(x, padding, viewport.width - floating.width - padding);
  } else {
    const left = (final === "start") !== (dir === "rtl");
    x = left ? anchor.x - offset - floating.width : anchor.x + anchor.width + offset;
    y = alignOn(anchor.y, anchor.height, floating.height, align, false);
    y = clamp(y, padding, viewport.height - floating.height - padding);
  }
  const placement = (align === "center" ? final : `${final}-${align}`) as Placement;
  return { x: Math.round(x), y: Math.round(y), placement };
}

function parse(placement: Placement): [Side, Align] {
  const [side, align = "center"] = placement.split("-") as [Side, Align | undefined];
  return [side, align];
}

/** Free space between the anchor and the viewport edge on one side, minus the offset. */
function roomOn(side: Side, input: PositionInput, dir: "ltr" | "rtl"): number {
  const { anchor, viewport, offset } = input;
  if (side === "top") return anchor.y - offset;
  if (side === "bottom") return viewport.height - (anchor.y + anchor.height) - offset;
  const left = (side === "start") !== (dir === "rtl");
  return left ? anchor.x - offset : viewport.width - (anchor.x + anchor.width) - offset;
}

/** Start of the panel along the anchor: centered, or on its start or end edge. */
function alignOn(start: number, length: number, size: number, align: Align, reversed: boolean) {
  if (align === "center") return start + (length - size) / 2;
  const atStart = (align === "start") !== reversed;
  return atStart ? start : start + length - size;
}

/** Keeps a value between min and max; when the range is empty, min wins. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}
