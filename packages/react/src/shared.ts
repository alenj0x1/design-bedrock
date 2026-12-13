import type { ChangeEvent, ReactNode, Ref, RefObject } from "react";

/** Children as the list a core render function takes. */
export function childList(children: ReactNode): ReactNode[] {
  if (children === undefined || children === null || children === false) return [];
  return Array.isArray(children) ? children : [children];
}

/** Gives `value` to a ref the caller passed, whatever its kind. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) (ref as RefObject<T | null>).current = value;
}

/** Passthrough attributes, without the ones that are not set. */
export function defined<T extends object>(attrs: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(attrs)) if (value !== undefined) out[name] = value;
  return out as { [K in keyof T]?: Exclude<T[K], undefined> };
}

/** Props of the input part of a checkbox, radio or switch, controlled or not. */
export function checkedPart(
  controlled: boolean,
  checked: boolean,
  onChange: (event: ChangeEvent<HTMLInputElement>) => void,
  ref: unknown,
): Record<string, unknown> {
  // The core wrote checked as an attribute; React wants it as the value or the default.
  return controlled
    ? { checked, onChange, ref }
    : { checked: undefined, defaultChecked: checked, onChange, ref };
}
