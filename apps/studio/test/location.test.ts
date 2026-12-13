import { encodeLink } from "@design-bedrock/link";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hasTheme,
  linkWins,
  loadSaved,
  readTheme,
  readView,
  save,
  writeFragment,
} from "../src/state/location.ts";
import { FIRST_SCREEN } from "../src/state/store.ts";
import { newDoc, setPill } from "../src/state/theme-doc.ts";

describe("fragment", () => {
  it("reads the view, mode and language and ignores anything else", () => {
    expect(readView("#t=1.b.x&v=contrast&m=dark&l=es")).toEqual({
      view: "contrast",
      mode: "dark",
      lang: "es",
    });
    expect(readView("#t=1.b.x&v=screens&m=light&l=en")).toEqual({
      view: "screens",
      mode: "light",
      lang: "en",
    });
    expect(readView("#v=unknown&m=sepia&l=fr&x=1")).toEqual({});
  });

  it("leaves the default view out of the fragment", async () => {
    const doc = newDoc("Acme");
    expect(await writeFragment(doc, { view: "components", mode: "light", lang: "en" })).not.toMatch(
      /v=/,
    );
    expect(await writeFragment(doc, { view: "tokens", mode: "light", lang: "en" })).toMatch(
      /&v=tokens&/,
    );
  });

  it("finds the theme parameter only as a whole key", () => {
    expect(hasTheme("#t=1.z.abc")).toBe(true);
    expect(hasTheme("#m=light&t=1.z.abc")).toBe(true);
    expect(hasTheme("#at=1&m=light")).toBe(false);
  });

  it("round-trips a theme through the fragment", async () => {
    const doc = setPill(newDoc("Acme"), true);
    const hash = await writeFragment(doc, { view: "contrast", mode: "both", lang: "en" });
    expect(readView(hash)).toEqual({ view: "contrast", mode: "both", lang: "en" });
    expect(await readTheme(hash)).toEqual({ doc });
  });

  it("round-trips a theme and screen document through link format 2", async () => {
    const doc = setPill(newDoc("Acme"), true);
    const hash = await writeFragment(
      doc,
      { view: "screens", mode: "dark", lang: "es" },
      FIRST_SCREEN,
    );
    expect(hash).toMatch(/^#t=2\./);
    expect(readView(hash)).toEqual({ view: "screens", mode: "dark", lang: "es" });
    expect(await readTheme(hash)).toEqual({ doc, screen: FIRST_SCREEN });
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
  const tab = new Map<string, string>();
  const storage = (map: Map<string, string>) => ({
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  });
  vi.stubGlobal("localStorage", storage(items));
  vi.stubGlobal("sessionStorage", storage(tab));
  afterEach(() => {
    items.clear();
    tab.clear();
  });

  it("round-trips what it saves", () => {
    const doc = setPill(newDoc("Acme"), true);
    save({ doc, mode: "dark", lang: "es", hash: "#t=1.z.abc&m=dark&l=es" });
    expect(loadSaved()).toEqual({ doc, mode: "dark", lang: "es", hash: "#t=1.z.abc&m=dark&l=es" });
  });

  it("keeps the address only for this tab, with this tab's copy", () => {
    const doc = setPill(newDoc("Acme"), true);
    const other = newDoc("Other");
    save({ doc, mode: "dark", lang: "es", hash: "#t=1.z.abc" });
    // Another tab saves later: this tab still reloads its own copy.
    items.set("design-bedrock.studio.v1", JSON.stringify({ doc: other }));
    expect(loadSaved().doc).toEqual(doc);
    // A new tab has no address of its own, so a link opened there wins.
    tab.clear();
    expect(loadSaved()).toEqual({ doc: other });
    expect(linkWins(loadSaved(), "#t=1.z.abc")).toBe(true);
  });

  it("prefers the copy saved at the same address, and any other link over it", () => {
    const doc = newDoc("Acme");
    const hash = "#t=1.z.abc&m=light&l=en";
    // A reload within the delay: the address still holds the link from before the edit.
    expect(linkWins({ doc, hash }, hash)).toBe(false);
    // A link opened fresh, or with nothing saved.
    expect(linkWins({ doc, hash }, "#t=1.z.other&m=light&l=en")).toBe(true);
    expect(linkWins({ doc }, hash)).toBe(true);
    expect(linkWins({}, hash)).toBe(true);
    // No link: the saved copy, if any.
    expect(linkWins({ doc, hash }, "")).toBe(false);
    expect(linkWins({ doc, hash: "" }, "#m=dark")).toBe(false);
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
