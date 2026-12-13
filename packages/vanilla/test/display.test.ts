// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mountDocument, start } from "../src/index.ts";

start();

function mount(root: unknown): HTMLElement {
  const container = document.createElement("div");
  document.body.replaceChildren(container);
  mountDocument(container, { version: 1, root });
  return container;
}

describe("alert dismiss", () => {
  const dismissible = { component: "alert", props: { dismissible: true }, children: ["Saved"] };

  it("fires bd-dismiss on the alert and removes it", () => {
    const container = mount(dismissible);
    const alert = container.querySelector(".bd-alert") as HTMLElement;
    const listener = vi.fn();
    container.addEventListener("bd-dismiss", listener);
    (container.querySelector(".bd-alert__dismiss") as HTMLButtonElement).click();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0].target).toBe(alert);
    expect(container.querySelector(".bd-alert")).toBeNull();
  });

  it("installs its listeners once, however often start() runs", () => {
    start();
    start(document);
    const container = mount(dismissible);
    const listener = vi.fn((event: Event) => event.preventDefault());
    container.addEventListener("bd-dismiss", listener);
    (container.querySelector(".bd-alert__dismiss") as HTMLButtonElement).click();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps the alert when a listener cancels the event", () => {
    const container = mount(dismissible);
    container.addEventListener("bd-dismiss", (event) => event.preventDefault(), { once: true });
    (container.querySelector(".bd-alert__dismiss") as HTMLButtonElement).click();
    expect(container.querySelector(".bd-alert")).not.toBeNull();
  });

  it("does nothing for clicks elsewhere in the alert", () => {
    const container = mount({
      component: "alert",
      props: { dismissible: true },
      children: [{ component: "button", children: ["Undo"] }],
    });
    const listener = vi.fn();
    container.addEventListener("bd-dismiss", listener);
    (container.querySelector(".bd-alert__content .bd-button") as HTMLButtonElement).click();
    expect(listener).not.toHaveBeenCalled();
    expect(container.querySelector(".bd-alert")).not.toBeNull();
  });
});

describe("avatar fallback", () => {
  it("hides a photo that fails to load, so the initials show", () => {
    const container = mount({
      component: "avatar",
      props: { name: "Ada Lovelace", src: "/missing.png", locale: "en" },
    });
    const image = container.querySelector(".bd-avatar__image") as HTMLImageElement;
    expect(image.hidden).toBe(false);
    image.dispatchEvent(new Event("error"));
    expect(image.hidden).toBe(true);
    expect(container.querySelector(".bd-avatar__initials")?.textContent).toBe("AL");
  });

  it("leaves other images alone", () => {
    document.body.innerHTML = '<img src="/x.png" alt="">';
    const image = document.querySelector("img") as HTMLImageElement;
    image.dispatchEvent(new Event("error"));
    expect(image.hidden).toBe(false);
  });
});
