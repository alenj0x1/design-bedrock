import type { OptionsOf, progress } from "@design-bedrock/specs";
import { createId } from "./ids.ts";
import { percentFormat, safeLocale } from "./locale.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type ProgressOptions = OptionsOf<typeof progress>;

/** Attributes a progress bar passes through unchanged; a test keeps it equal to the spec's list. */
export const PROGRESS_PASSTHROUGH = ["id"] as const;

export type ProgressAttrs = Partial<Record<(typeof PROGRESS_PASSTHROUGH)[number], string>>;

/** The value and max a <progress> gets: max above 0 (100 otherwise), value within 0..max. */
export function progressRange(
  value: number | null | undefined,
  max: number | null | undefined,
): { value: number | null; max: number } {
  const total = typeof max === "number" && Number.isFinite(max) && max > 0 ? max : 100;
  if (typeof value !== "number" || !Number.isFinite(value)) return { value: null, max: total };
  return { value: Math.min(Math.max(value, 0), total), max: total };
}

/**
 * The value as a whole percentage in the locale's style (40%, 40 %, %40), cut down so a task
 * that is not finished never shows 100%.
 */
export function formatPercent(value: number, max: number, locale?: string | null): string {
  return percentFormat(safeLocale(locale)).format(Math.floor((value * 100) / max + 1e-9) / 100);
}

/**
 * A labelled progress bar. The bar's id is the root id plus "-bar"; pass `barId` to choose it
 * when the root has none (React passes one from useId), or a new one is made.
 */
export function renderProgress(
  options: ProgressOptions,
  extra?: ProgressAttrs,
  barId?: string,
): VNode {
  const { value, max } = progressRange(options.value, options.max);
  const id = extra?.id ? `${extra.id}-bar` : (barId ?? createId("bd-progress"));

  const header: Child[] = [
    h("label", { class: "bd-progress__label", for: id }, [options.label ?? ""]),
  ];
  const text =
    options.valueText || (value === null ? undefined : formatPercent(value, max, options.locale));
  if (text && options.showValue !== false) {
    header.push(h("span", { class: "bd-progress__value", "aria-hidden": "true" }, [text]));
  }

  const bar: Attrs = { class: "bd-progress__bar", id, max: String(max) };
  if (value !== null) bar.value = String(value);
  if (options.valueText) bar["aria-valuetext"] = options.valueText;

  const attrs: Attrs = { class: "bd-progress" };
  if (options.tone && options.tone !== "accent") attrs["data-bd-tone"] = options.tone;
  return h(
    "div",
    { ...attrs, ...passthrough(PROGRESS_PASSTHROUGH, extra) },
    [h("div", { class: "bd-progress__header" }, header), h("progress", bar, [], "bar")],
    "root",
  );
}
