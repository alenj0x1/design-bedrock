import type { alert, OptionsOf } from "@design-bedrock/specs";
import { renderButton } from "./button.ts";
import { type IconName, renderIcon } from "./icon.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type AlertOptions = OptionsOf<typeof alert>;
export type AlertTone = NonNullable<AlertOptions["tone"]>;
export type AlertLive = NonNullable<AlertOptions["live"]>;

/** Attributes an alert passes through unchanged; a test keeps it equal to the spec's list. */
export const ALERT_PASSTHROUGH = ["id"] as const;

export type AlertAttrs = Partial<Record<(typeof ALERT_PASSTHROUGH)[number], string>>;

/** The icon each tone shows. */
export const ALERT_ICONS: Readonly<Record<AlertTone, IconName>> = {
  info: "info",
  success: "check-circle",
  warning: "alert-triangle",
  danger: "alert-circle",
  neutral: "info",
};

/** The live region role for a live setting: status is polite, alert is assertive. */
export function alertRole(live: AlertLive | undefined): "status" | "alert" | undefined {
  if (live === "polite") return "status";
  if (live === "assertive") return "alert";
  return undefined;
}

export function alertAttrs(options: AlertOptions, extra?: AlertAttrs): Attrs {
  const attrs: Attrs = { class: "bd-alert" };
  if (options.tone && options.tone !== "info") attrs["data-bd-tone"] = options.tone;
  const role = alertRole(options.live);
  if (role) attrs.role = role;
  return { ...attrs, ...passthrough(ALERT_PASSTHROUGH, extra) };
}

/** An alert; the close button is the part named "dismiss". */
export function renderAlert<C = never>(
  options: AlertOptions,
  children: Child<C>[],
  extra?: AlertAttrs,
): VNode<C> {
  const parts: Child<C>[] = [];
  if (options.icon !== false) {
    const icon = renderIcon({ name: ALERT_ICONS[options.tone ?? "info"] });
    parts.push({ ...icon, attrs: { ...icon.attrs, class: "bd-icon bd-alert__icon" } });
  }
  const body: Child<C>[] = [];
  if (options.title) body.push(h("p", { class: "bd-alert__title" }, [options.title]));
  if (children.length > 0) body.push(h("div", { class: "bd-alert__content" }, children));
  parts.push(h("div", { class: "bd-alert__body" }, body));
  if (options.dismissible) {
    const button = renderButton<C>({ variant: "ghost", size: "sm" }, [renderIcon({ name: "x" })], {
      "aria-label": options.dismissLabel || "Dismiss",
    });
    parts.push({
      ...button,
      attrs: { ...button.attrs, class: "bd-button bd-alert__dismiss" },
      part: "dismiss",
    });
  }
  return h("div", alertAttrs(options, extra), parts, "root");
}
