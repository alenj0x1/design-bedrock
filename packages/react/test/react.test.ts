// @vitest-environment jsdom
import { SPECS } from "@design-bedrock/specs";
import { renderTree, toHtml } from "@design-bedrock/vanilla";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button, Render } from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const examples = SPECS.flatMap((spec) =>
  spec.examples.map((example) => [`${spec.name}/${example.id}`, example.tree] as const),
);

/**
 * The DOM that HTML builds: attribute names are case-insensitive, and React writes some in
 * camelCase (readOnly, autoComplete), so both sides are parsed before comparing.
 */
function parsed(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.innerHTML;
}

describe("DOM parity", () => {
  it.each(examples)("%s renders the same HTML in React as in vanilla", (_, tree) => {
    const react = renderToStaticMarkup(createElement(Render, { node: tree }));
    expect(parsed(react)).toBe(parsed(toHtml(renderTree(tree))));
  });
});

function mount(element: ReturnType<typeof createElement>) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root };
}

describe("Button", () => {
  it("calls onClick, and not while loading or disabled but focusable", () => {
    const onClick = vi.fn();
    const { container, root } = mount(createElement(Button, { onClick }, "Save"));
    const button = container.querySelector("button") as HTMLButtonElement;
    act(() => button.click());
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => root.render(createElement(Button, { onClick, loading: true }, "Save")));
    act(() => button.click());
    act(() =>
      root.render(
        createElement(Button, { onClick, disabled: true, focusableWhenDisabled: true }, "Save"),
      ),
    );
    act(() => button.click());
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("asks for the opposite value of a toggle", () => {
    const onPressedChange = vi.fn();
    const { container } = mount(createElement(Button, { pressed: true, onPressedChange }, "Bold"));
    act(() => (container.querySelector("button") as HTMLButtonElement).click());
    expect(onPressedChange).toHaveBeenCalledWith(false);
  });

  it("forwards its ref to the native element", () => {
    let element: HTMLElement | null = null;
    mount(
      createElement(
        Button,
        {
          ref: (node: HTMLButtonElement | HTMLAnchorElement | null) => {
            element = node;
          },
        },
        "Go",
      ),
    );
    expect((element as HTMLElement | null)?.tagName).toBe("BUTTON");
  });
});
