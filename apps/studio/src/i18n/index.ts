import { createContext, useContext } from "react";
import { en, type Messages } from "./en.ts";
import { es } from "./es.ts";

export type Lang = "en" | "es";

export const MESSAGES: Record<Lang, Messages> = { en, es };

export function preferredLang(): Lang {
  for (const tag of navigator.languages ?? [navigator.language]) {
    if (tag.toLowerCase().startsWith("es")) return "es";
    if (tag.toLowerCase().startsWith("en")) return "en";
  }
  return "en";
}

/** Fills `{name}` placeholders. Values are shown as text, never as markup. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export function formatNumber(lang: Lang, value: number, digits = 2): string {
  return new Intl.NumberFormat(lang === "es" ? "es-419" : "en-US", {
    maximumFractionDigits: digits,
  }).format(value);
}

export const I18n = createContext<{ lang: Lang; t: Messages }>({ lang: "en", t: en });

export function useI18n() {
  return useContext(I18n);
}
