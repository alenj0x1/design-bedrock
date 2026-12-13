import "@angular/compiler";
import { Component } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideServerRendering, renderApplication } from "@angular/platform-server";
import { describe, expect, it } from "vitest";
import { BdButton, BdIcon, BdRender } from "../src/index.ts";

const App = Component({
  selector: "bd-app",
  imports: [BdButton, BdIcon, BdRender],
  template: `<button bdButton variant="solid" tone="accent" loading>Save</button><svg bdIcon name="x" label="Close"></svg><main [bdRender]="doc"></main>`,
})(
  class {
    doc = { version: 1, root: { component: "button", children: ["Hidden"] } };
  },
);

/** The attributes of the first `<tag ...>` in the HTML, sorted, without Angular's own. */
function attributes(html: string, tag: string): string[] {
  const start = html.match(new RegExp(`<${tag}\\b([^>]*)>`))?.[1] ?? "";
  return [...start.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)]
    .map(([, name, value]) => `${name}=${value ?? ""}`)
    .filter((attr) => !/^(_ng|ng)/.test(attr))
    .sort();
}

describe("server rendering", () => {
  it("writes the core's attributes and runs no browser effects", async () => {
    const html = await renderApplication(
      (context) => bootstrapApplication(App, { providers: [provideServerRendering()] }, context),
      { document: "<!doctype html><html><head></head><body><bd-app></bd-app></body></html>" },
    );
    expect(attributes(html, "button")).toEqual([
      "aria-disabled=true",
      "class=bd-button",
      "data-bd-loading=",
      "data-bd-tone=accent",
      "data-bd-variant=solid",
      "type=button",
    ]);
    expect(attributes(html, "svg")).toEqual([
      "aria-label=Close",
      "class=bd-icon",
      "focusable=false",
      "role=img",
      "viewBox=0 0 24 24",
    ]);
    expect(html).toContain('<path d="M6 6l12 12"></path>');
    expect(html).not.toContain("data-bd-announcer");
    expect(html).toMatch(/<main[^>]*><\/main>/);
    expect(html).not.toContain("Hidden");
  });
});
