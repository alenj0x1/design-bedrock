import { encodeLink } from "@design-bedrock/link";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hasTheme,
  loadSaved,
  readTheme,
  readView,
  save,
  writeFragment,
} from "../src/state/location.ts";
import { newDoc, setPill } from "../src/state/theme-doc.ts";

describe("fragment", () => {
  it("reads the mode and language and ignores anything else", () => {
    expect(readView("#t=1.b.x&m=dark&l=es")).toEqual({ mode: "dark", lang: "es" });
    expect(readView("#m=sepia&l=fr&x=1")).toEqual({});
  });

  it("finds the theme parameter only as a whole key", () => {
    expect(hasTheme("#t=1.z.abc")).toBe(true);
    expect(hasTheme("#m=light&t=1.z.abc")).toBe(true);
    expect(hasTheme("#at=1&m=light")).toBe(false);
  });

  it("round-trips a theme through the fragment", async () => {
    const doc = setPill(newDoc("Acme"), true);
    const hash = await writeFragment(doc, { mode: "both", lang: "en" });
    expect(readView(hash)).toEqual({ mode: "both", lang: "en" });
    expect(await readTheme(hash)).toEqual({ doc });
  });

  it("reports a broken link with its code", async () => {
    expect(await readTheme("#t=1.z.!!!")).toMatchObject({ failure: { code: "malformed" } });
  });

  it("reports a link whose theme is invalid", async () => {
    const param = await encodeLink({ theme: { name: "x", colors: { accent: "red" } } });
    expect(await readTheme(`#${param}`)).toMatchObject({ failure: { code: "invalid-theme" } });
  });
});

describe("saved state", () => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  });
  afterEach(() => items.clear());

  it("round-trips what it saves", () => {
    const doc = setPill(newDoc("Acme"), true);
    save({ doc, mode: "dark", lang: "es" });
    expect(loadSaved()).toEqual({ doc, mode: "dark", lang: "es" });
  });

  it("treats unreadable or invalid storage as nothing", () => {
    const key = "design-bedrock.studio.v1";
    items.set(key, "{not json");
    expect(loadSaved()).toEqual({});
    items.set(key, JSON.stringify({ doc: { name: 3 } }));
    expect(loadSaved()).toEqual({});
    items.set(key, JSON.stringify({ mode: "sepia", lang: "fr" }));
    expect(loadSaved()).toEqual({});
  });
});
