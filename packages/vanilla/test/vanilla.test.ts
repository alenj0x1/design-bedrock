// @vitest-environment jsdom
import { h } from "@design-bedrock/core";
import { DocumentError } from "@design-bedrock/specs";
import { describe, expect, it, vi } from "vitest";
import { documentToHtml, mountDocument, setLoading, start, toDom, toHtml } from "../src/index.ts";

describe("toHtml", () => {
  it("escapes text and attribute values", () => {
    const node = h("button", { class: "bd-button", title: `"><script>` }, ["<b>&'"]);
    expect(toHtml(node)).toBe(
      '<button class="bd-button" title="&quot;&gt;&lt;script&gt;">&lt;b&gt;&amp;&#x27;</button>',
    );
  });

  it("refuses elements and attributes that could run code", () => {
    expect(() => toHtml(h("script", {}, ["x"]))).toThrow(/Refused element/);
    expect(() => toHtml(h("button", { onclick: "x" }))).toThrow(/Refused attribute/);
    expect(() => toHtml(h("div", { style: "x" }))).toThrow(/Refused attribute/);
    expect(() => toDom(h("iframe", {}))).toThrow(/Refused element/);
  });
});

describe("documents", () => {
  const doc = {
    version: 1,
    root: {
      component: "button",
      props: { variant: "solid", tone: "accent" },
      children: [{ component: "icon", props: { name: "plus" } }, "New <project>"],
    },
  };

  it("writes a valid document as HTML", () => {
    expect(documentToHtml(doc)).toContain('data-bd-variant="solid"');
    expect(documentToHtml(doc)).toContain("New &lt;project&gt;");
  });

  it("refuses an invalid document before rendering", () => {
    expect(() => documentToHtml({ version: 1, root: { component: "script" } })).toThrow(
      DocumentError,
    );
  });

  it("mounts DOM with text nodes and SVG in its namespace", () => {
    const container = document.createElement("div");
    mountDocument(container, doc);
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("New <project>");
    expect(container.querySelector("svg")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(container.querySelector("script")).toBeNull();
  });
});

describe("start", () => {
  start();

  it("swallows clicks on inert buttons before the app sees them", () => {
    document.body.innerHTML = '<button class="bd-button" aria-disabled="true">Publish</button>';
    const button = document.querySelector("button") as HTMLButtonElement;
    const listener = vi.fn();
    button.addEventListener("click", listener);
    button.click();
    expect(listener).not.toHaveBeenCalled();
  });

  it("flips aria-pressed and lets a listener cancel it", () => {
    document.body.innerHTML = '<button class="bd-button" aria-pressed="false">Bold</button>';
    const button = document.querySelector("button") as HTMLButtonElement;
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    button.addEventListener("bd-pressed-change", (event) => event.preventDefault(), { once: true });
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  it("does not flip aria-pressed when the click was prevented", () => {
    document.body.innerHTML = '<button class="bd-button" aria-pressed="false">Bold</button>';
    const button = document.querySelector("button") as HTMLButtonElement;
    button.addEventListener("click", (event) => event.preventDefault(), { once: true });
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("sets loading and announces it", async () => {
    document.body.innerHTML = '<button class="bd-button">Save</button>';
    const button = document.querySelector("button") as HTMLButtonElement;
    setLoading(button, true, "Saving");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    await vi.waitFor(() =>
      expect(document.querySelector("[data-bd-announcer]")?.textContent).toBe("Saving"),
    );
    setLoading(button, false);
    expect(button.hasAttribute("data-bd-loading")).toBe(false);
  });
});
