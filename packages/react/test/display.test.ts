// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { Alert, Avatar, Progress } from "../src/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mount(element: ReturnType<typeof createElement>) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return { container, root };
}

describe("Alert", () => {
  it("calls onDismiss from the close button", () => {
    const onDismiss = vi.fn();
    const { container } = mount(createElement(Alert, { dismissible: true, onDismiss }, "Saved"));
    act(() => (container.querySelector(".bd-alert__dismiss") as HTMLButtonElement).click());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("forwards its ref to the root and sets the role from live", () => {
    let element: HTMLElement | null = null;
    mount(
      createElement(Alert, {
        live: "assertive",
        title: "Payment failed",
        ref: (node: HTMLDivElement | null) => {
          element = node;
        },
      }),
    );
    expect((element as HTMLElement | null)?.getAttribute("role")).toBe("alert");
  });
});

describe("Avatar", () => {
  it("falls back to the initials when the photo fails, and tries a new photo again", () => {
    const { container, root } = mount(
      createElement(Avatar, { name: "Ada Lovelace", src: "/missing.png", locale: "en" }),
    );
    const image = () => container.querySelector(".bd-avatar__image") as HTMLImageElement;
    expect(image().hidden).toBe(false);
    act(() => {
      image().dispatchEvent(new Event("error"));
    });
    expect(image().hidden).toBe(true);
    expect(container.querySelector(".bd-avatar__initials")?.textContent).toBe("AL");
    act(() =>
      root.render(createElement(Avatar, { name: "Ada Lovelace", src: "/other.png", locale: "en" })),
    );
    expect(image().hidden).toBe(false);
  });
});

describe("Progress", () => {
  it("labels the bar with a generated id when none is given", () => {
    const { container } = mount(createElement(Progress, { label: "Uploading", value: 10 }));
    const bar = container.querySelector("progress") as HTMLProgressElement;
    const label = container.querySelector("label") as HTMLLabelElement;
    expect(bar.id).not.toBe("");
    expect(label.htmlFor).toBe(bar.id);
    expect(bar.labels?.[0]).toBe(label);
  });
});
