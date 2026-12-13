// Example screens to start from. Written in English; the composer writes their text out in the
// Studio's language (src/i18n/components.ts). A screen whose components are not all in SPECS yet
// is left out, so each one appears as soon as its components are merged.

import type { ComponentNode, DocumentNode, ScreenDocument } from "@design-bedrock/specs";
import { COMPONENT_WORDS, translateTree, type WordsLang } from "../i18n/components.ts";
import { readScreen, SPEC_MAP } from "./screen-doc.ts";

export type ScreenId = "sign-in" | "settings" | "dashboard" | "empty" | "notice";

const node = (
  component: string,
  props: ComponentNode["props"] = {},
  children: readonly DocumentNode[] = [],
): ComponentNode => ({
  component,
  ...(Object.keys(props ?? {}).length > 0 ? { props } : {}),
  ...(children.length > 0 ? { children } : {}),
});

const SIGN_IN: ScreenDocument = {
  version: 1,
  title: "Sign in",
  root: node("card", { as: "section", title: "Sign in", titleLevel: 2 }, [
    node("stack", { as: "form", gap: "4", action: "/sign-in", method: "post" }, [
      node("field", { label: "Email", type: "email", autocomplete: "email", required: true }),
      node("field", {
        label: "Password",
        type: "password",
        autocomplete: "current-password",
        revealable: true,
        required: true,
      }),
      node("checkbox", {}, ["Remember me"]),
      node("button", { variant: "solid", tone: "accent", type: "submit", fullWidth: true }, [
        "Sign in",
      ]),
    ]),
  ]),
};

const SETTINGS: ScreenDocument = {
  version: 1,
  title: "Account settings",
  root: node("stack", { as: "main", gap: "6" }, [
    node("heading", { level: 1 }, ["Account settings"]),
    node("card", { as: "section", title: "Profile", titleLevel: 2 }, [
      node("field", { label: "Full name", autocomplete: "name", value: "Ana Torres" }),
      node("field", {
        label: "Email",
        type: "email",
        description: "We send receipts and security alerts here.",
        value: "ana@example.com",
      }),
      node("select", { label: "Language" }, [
        node("option", { label: "English", value: "en", selected: true }),
        node("option", { label: "Español", value: "es" }),
      ]),
    ]),
    node("card", { as: "section", title: "Notifications", titleLevel: 2 }, [
      node("switch", { checked: true }, ["Weekly summary"]),
      node("switch", {}, ["Product news"]),
    ]),
    node("stack", { direction: "row", gap: "3", justify: "end" }, [
      node("button", {}, ["Cancel"]),
      node("button", { variant: "solid", tone: "accent" }, ["Save changes"]),
    ]),
  ]),
};

const stat = (title: string, value: string, badge: ComponentNode, progress: number) =>
  node("card", { title }, [
    node("stack", { direction: "row", align: "center", justify: "between" }, [
      node("text", { size: "lg", weight: "semibold" }, [value]),
      badge,
    ]),
    node("progress", { label: title, value: progress, max: 100 }),
  ]);

const DASHBOARD: ScreenDocument = {
  version: 1,
  title: "Dashboard",
  root: node("stack", { as: "main", gap: "6" }, [
    node("stack", { direction: "row", align: "center", justify: "between" }, [
      node("heading", { level: 1 }, ["Dashboard"]),
      node("button", { variant: "solid", tone: "accent" }, [
        node("icon", { name: "plus" }),
        "New project",
      ]),
    ]),
    node("grid", { minColumnWidth: "sm", as: "section" }, [
      stat("Storage", "12.4 GB", node("badge", { tone: "success" }, ["Healthy"]), 62),
      stat("Builds this month", "418", node("badge", { tone: "accent" }, ["+12%"]), 84),
      stat("Seats", "9 of 10", node("badge", { tone: "warning" }, ["Almost full"]), 90),
    ]),
  ]),
};

const EMPTY: ScreenDocument = {
  version: 1,
  title: "No projects yet",
  root: node("stack", { as: "main", gap: "4", align: "start" }, [
    node("alert", { tone: "warning", title: "Your trial ends in 3 days" }, [
      "Add a payment method to keep your projects.",
    ]),
    node("heading", { level: 1 }, ["No projects yet"]),
    node("text", { tone: "secondary" }, ["Projects keep your themes and screens together."]),
    node("button", { variant: "solid", tone: "accent" }, [
      node("icon", { name: "plus" }),
      "New project",
    ]),
  ]),
};

/** Needs only an alert and a button, so there is always one screen to start from. */
const NOTICE: ScreenDocument = {
  version: 1,
  title: "Unsaved changes",
  root: node("alert", { tone: "warning", title: "Unsaved changes" }, [
    "Your last edits are only on this device. ",
    node("button", { size: "sm" }, ["Save now"]),
  ]),
};

const ALL: readonly { id: ScreenId; doc: ScreenDocument }[] = [
  { id: "sign-in", doc: SIGN_IN },
  { id: "settings", doc: SETTINGS },
  { id: "dashboard", doc: DASHBOARD },
  { id: "empty", doc: EMPTY },
  { id: "notice", doc: NOTICE },
];

/** The examples whose components all exist, as parseDocument returns them. */
export const SCREENS: readonly { id: ScreenId; doc: ScreenDocument }[] = ALL.flatMap(
  ({ id, doc }) => {
    const valid = readScreen(doc);
    return valid ? [{ id, doc: valid }] : [];
  },
);

/** Every example, for the tests that check them once their components exist. */
export const ALL_SCREENS = ALL;

/** A screen with its text in a language: what the composer puts in when one is chosen. */
export function inLanguage(doc: ScreenDocument, lang: WordsLang): ScreenDocument {
  const words = COMPONENT_WORDS[lang];
  const root = translateTree(doc.root, SPEC_MAP, words);
  const title = doc.title === undefined ? undefined : (words.text[doc.title] ?? doc.title);
  return (
    readScreen(title === undefined ? { version: 1, root } : { version: 1, title, root }) ?? doc
  );
}
