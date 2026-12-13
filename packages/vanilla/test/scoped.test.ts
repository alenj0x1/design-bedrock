// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mountDocument, start } from "../src/index.ts";

function toggle(): string {
  return '<button class="bd-button" aria-pressed="false">Bold</button>';
}

describe("start on an element", () => {
  it("gives behavior only to the elements inside it", () => {
    document.body.innerHTML = `<div id="inside">${toggle()}</div><div id="outside">${toggle()}</div>`;
    const inside = document.querySelector("#inside") as HTMLElement;
    start(inside);
    const [first, second] = document.querySelectorAll("button");
    first?.click();
    second?.click();
    expect(first?.getAttribute("aria-pressed")).toBe("true");
    expect(second?.getAttribute("aria-pressed")).toBe("false");
  });

  it("installs its listeners once per root", () => {
    document.body.innerHTML = `<div id="root">${toggle()}</div>`;
    const root = document.querySelector("#root") as HTMLElement;
    start(root);
    start(root);
    const listener = vi.fn();
    root.addEventListener("bd-pressed-change", listener);
    root.querySelector("button")?.click();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(root.querySelector("button")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("works for documents mounted inside it later, fields and mixed checkboxes included", () => {
    document.body.innerHTML = '<div id="root"></div><input id="far" data-bd-indeterminate>';
    const root = document.querySelector("#root") as HTMLElement;
    start(root);
    mountDocument(root, {
      version: 1,
      root: {
        component: "checkbox",
        props: { indeterminate: true },
        children: ["Select all"],
      },
    });
    return Promise.resolve().then(() => {
      const input = root.querySelector("input") as HTMLInputElement;
      expect(input.indeterminate).toBe(true);
      expect((document.querySelector("#far") as HTMLInputElement).indeterminate).toBe(false);
      mountDocument(root, {
        version: 1,
        root: {
          component: "field",
          props: { id: "q", label: "Search", clearable: true, value: "x" },
        },
      });
      const field = root.querySelector("input") as HTMLInputElement;
      (root.querySelector('[data-bd-action="clear"]') as HTMLButtonElement).click();
      expect(field.value).toBe("");
    });
  });
});
