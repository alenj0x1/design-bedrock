import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  forceStates,
  joinStylesheets,
  parseCss,
  previewCss,
  splitSelectors,
} from "../plugins/preview-css.ts";

const folder = new URL("../../../packages/css/src/", import.meta.url);
const files = new Map(
  readdirSync(folder)
    .filter((name) => name.endsWith(".css"))
    .map((name) => [name, readFileSync(new URL(name, folder), "utf8")]),
);

describe("the preview's copy of the component CSS", () => {
  it("adds a forced state to each interaction pseudo-class without new specificity", () => {
    expect(forceStates(".a:hover:not(:disabled)")).toBe(
      '.a:is(:hover, [data-bd-preview-state~="hover"], [data-bd-preview-state~="hover"] *):not(:disabled)',
    );
    expect(forceStates(".a:focus-visible, .b:focus")).toContain(
      ':is(:focus, [data-bd-preview-state~="focus"]',
    );
    expect(forceStates(".a:focus-visible")).not.toContain(":focus-visible-");
    expect(forceStates(".a:active::after")).toMatch(
      /\[data-bd-preview-state~="active"\] \*\)::after$/,
    );
    expect(forceStates(".a:disabled")).toBe(".a:disabled");
  });

  it("splits selector lists only on top-level commas", () => {
    expect(splitSelectors(".a:not(.b, .c), .d[x=','] ")).toEqual([".a:not(.b, .c)", ".d[x=',']"]);
  });

  it("keeps hover behind its media query and adds the forced state outside it", () => {
    const css = previewCss(
      "@layer x { @media (hover: hover) { .a:hover { color: red; } } .b { color: blue; } }",
    );
    const [layer] = parseCss(css);
    expect(layer?.kind).toBe("at");
    if (layer?.kind !== "at" || !layer.children) return;
    expect(layer.children.map((node) => node.prelude)).toEqual([
      "@media (hover: hover)",
      '.a:is([data-bd-preview-state~="hover"], [data-bd-preview-state~="hover"] *)',
      ".b",
    ]);
  });

  it("copies the reduced-motion rules under the preview's switch", () => {
    const css = previewCss(
      "@media (prefers-reduced-motion: reduce) { .a::after { animation-name: x; } }",
    );
    expect(css).toContain(":where([data-pv-reduced]) .a::after {");
    expect(css).toContain("@media (prefers-reduced-motion: reduce) {");
  });

  it("leaves keyframes, strings and declarations alone", () => {
    const source =
      '@keyframes bd-x { to { opacity: 0; } } .a { content: "{:hover}"; } @layer a, b;';
    const css = previewCss(source);
    expect(css).toContain("@keyframes bd-x { to { opacity: 0; } }");
    expect(css).toContain('content: "{:hover}";');
    expect(css).toContain("@layer a, b;");
  });

  it("reads every published stylesheet and forces every interaction state in it", () => {
    const joined = joinStylesheets(files);
    const css = previewCss(joined);
    expect(joined.startsWith(files.get("layers.css") as string)).toBe(true);
    const states = joined.match(/:(hover|active|focus-visible|focus-within)(?![\w-])/g) ?? [];
    const forced = css.match(/\[data-bd-preview-state~="\w+"\],/g) ?? [];
    expect(forced.length).toBeGreaterThanOrEqual(states.length);
    // Every block opened is closed, as a browser would read it.
    expect(css.split("{").length).toBe(css.split("}").length);
  });
});
