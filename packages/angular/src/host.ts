import { ElementRef, inject, Renderer2 } from "@angular/core";

/** Every option of a core function, with unset inputs allowed as undefined or null. */
export type Inputs<T> = { [K in keyof T]-?: T[K] | null | undefined };

/**
 * The options for a core function from a directive's inputs. Every key is required, so a new
 * spec option does not compile until its input exists. Unset inputs are left out: the core reads
 * a missing option as its default.
 */
export function options<T>(values: Inputs<T>): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null) out[key] = value;
  }
  return out as T;
}

const MANAGED = Symbol.for("design-bedrock.managed");

/**
 * The host element of a directive or component, without the attributes that only Angular reads:
 * the selector's (`bdButton`) and those of inputs that are not HTML attributes (`variant="solid"`
 * sets the input and, in Angular, the attribute too). Also marks the host so `@design-bedrock/vanilla`'s
 * custom elements leave adapter-owned elements alone. Call it in a field initializer; it runs on
 * the server too.
 */
export function hostElement<T extends Element>(templateAttributes: readonly string[]): T {
  const element = inject<ElementRef<T>>(ElementRef).nativeElement;
  (element as unknown as Record<symbol, unknown>)[MANAGED] = true;
  const renderer = inject(Renderer2);
  for (const name of templateAttributes) renderer.removeAttribute(element, name);
  return element;
}

/** Attributes for a core function from inputs: the unset ones are left out. */
export function attributes<T extends string>(
  values: Partial<Record<T, string | null | undefined>>,
): Partial<Record<T, string>> {
  const out: Partial<Record<T, string>> = {};
  for (const [key, value] of Object.entries(values) as [T, string | null | undefined][]) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/** A model value that a template may write as a bare attribute (`checked`): "" means true. */
export function isOn(value: unknown): boolean {
  return value === true || value === "";
}
