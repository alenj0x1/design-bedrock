// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { documentToHtml, mountDocument, start } from "../src/index.ts";

const form = {
  version: 1,
  root: {
    component: "radio-group",
    props: { legend: "Plan", name: "plan", value: "pro" },
    children: [
      { component: "radio", props: { value: "basic" }, children: ["Basic"] },
      { component: "radio", props: { value: "pro" }, children: ["Pro"] },
    ],
  },
};

function mountIn(formElement: HTMLFormElement, doc: unknown) {
  const container = document.createElement("div");
  formElement.append(container);
  mountDocument(container, doc);
  return container;
}

describe("selection controls in a native form", () => {
  it("sends their names and values with FormData", () => {
    const element = document.createElement("form");
    document.body.replaceChildren(element);
    mountIn(element, form);
    mountIn(element, {
      version: 1,
      root: {
        component: "checkbox",
        props: { name: "digest", value: "weekly", checked: true },
        children: ["Weekly summary"],
      },
    });
    mountIn(element, {
      version: 1,
      root: { component: "switch", props: { name: "updates" }, children: ["Updates"] },
    });
    mountIn(element, {
      version: 1,
      root: {
        component: "select",
        props: { label: "Country", name: "country" },
        children: [
          { component: "option", props: { value: "AR", label: "Argentina" } },
          { component: "option", props: { value: "MX", label: "Mexico", selected: true } },
        ],
      },
    });
    expect([...new FormData(element)]).toEqual([
      ["plan", "pro"],
      ["digest", "weekly"],
      ["country", "MX"],
    ]);

    (element.querySelector('[role="switch"]') as HTMLInputElement).click();
    (element.querySelector('input[value="basic"]') as HTMLInputElement).click();
    const native = element.querySelector("select") as HTMLSelectElement;
    native.value = "AR";
    expect(Object.fromEntries(new FormData(element))).toEqual({
      plan: "basic",
      digest: "weekly",
      updates: "on",
      country: "AR",
    });
  });

  it("keeps one radio of the group checked", () => {
    const element = document.createElement("form");
    document.body.replaceChildren(element);
    const container = mountIn(element, form);
    const [basic, pro] = container.querySelectorAll<HTMLInputElement>("input");
    expect(pro?.checked).toBe(true);
    basic?.click();
    expect(basic?.checked).toBe(true);
    expect(pro?.checked).toBe(false);
  });

  it("refuses to send a required control that is empty", () => {
    const element = document.createElement("form");
    document.body.replaceChildren(element);
    mountIn(element, {
      version: 1,
      root: {
        component: "select",
        props: { label: "Role", required: true },
        children: [
          { component: "option", props: { label: "Choose a role", placeholder: true } },
          { component: "option", props: { value: "viewer", label: "Viewer" } },
        ],
      },
    });
    expect(element.checkValidity()).toBe(false);
    (element.querySelector("select") as HTMLSelectElement).value = "viewer";
    expect(element.checkValidity()).toBe(true);
  });

  it("creates the ids that link a label, description and error", () => {
    const container = document.createElement("div");
    mountDocument(container, {
      version: 1,
      root: {
        component: "select",
        props: { label: "Role", error: "Choose one." },
        children: [{ component: "option", props: { label: "Viewer" } }],
      },
    });
    const native = container.querySelector("select") as HTMLSelectElement;
    expect(native.id).not.toBe("");
    expect(container.querySelector("label")?.htmlFor).toBe(native.id);
    const error = container.querySelector(`#${native.id}-error`);
    expect(error?.textContent).toBe("Choose one.");
    expect(native.getAttribute("aria-describedby")).toBe(error?.id);
  });

  it("writes the indeterminate option as a data attribute, since HTML has none", () => {
    const html = documentToHtml({
      version: 1,
      root: { component: "checkbox", props: { indeterminate: true }, children: ["All"] },
    });
    expect(html).toContain(' data-bd-indeterminate=""');
    expect(html).not.toContain(" indeterminate");
  });
});

describe("start: indeterminate checkboxes", () => {
  const mixed = {
    version: 1,
    root: { component: "checkbox", props: { indeterminate: true }, children: ["Select all"] },
  };

  it("sets the property from the attribute, for checkboxes there before and after start", async () => {
    const before = document.createElement("div");
    document.body.replaceChildren(before);
    mountDocument(before, mixed);
    start();
    expect((before.querySelector("input") as HTMLInputElement).indeterminate).toBe(true);

    const after = document.createElement("div");
    document.body.append(after);
    mountDocument(after, mixed);
    const input = after.querySelector("input") as HTMLInputElement;
    await vi.waitFor(() => expect(input.indeterminate).toBe(true));

    input.removeAttribute("data-bd-indeterminate");
    await vi.waitFor(() => expect(input.indeterminate).toBe(false));
    input.setAttribute("data-bd-indeterminate", "");
    await vi.waitFor(() => expect(input.indeterminate).toBe(true));
  });

  it("installs its observer once, however many times start() runs", () => {
    start();
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const changes = vi.spyOn(document, "addEventListener");
    start();
    start(document);
    expect(observe).not.toHaveBeenCalled();
    expect(changes).not.toHaveBeenCalled();
    observe.mockRestore();
    changes.mockRestore();
  });

  it("clears the attribute when a click clears the mixed state", async () => {
    start();
    const container = document.createElement("div");
    document.body.replaceChildren(container);
    mountDocument(container, mixed);
    const input = container.querySelector("input") as HTMLInputElement;
    await vi.waitFor(() => expect(input.indeterminate).toBe(true));
    input.click();
    expect(input.indeterminate).toBe(false);
    expect(input.checked).toBe(true);
    expect(input.hasAttribute("data-bd-indeterminate")).toBe(false);
  });
});
