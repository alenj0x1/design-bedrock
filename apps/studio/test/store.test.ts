import { describe, expect, it, vi } from "vitest";
import { ThemeStore } from "../src/state/store.ts";
import { newDoc, rename, type ThemeDoc } from "../src/state/theme-doc.ts";

const named = (name: string) => (doc: ThemeDoc) => rename(doc, name);

describe("ThemeStore", () => {
  it("undoes and redoes one change at a time", () => {
    const store = new ThemeStore(newDoc("a"));
    store.update(named("b"));
    store.update(named("c"));
    store.undo();
    expect(store.getState().doc.name).toBe("b");
    store.undo();
    expect(store.getState()).toMatchObject({ doc: { name: "a" }, canUndo: false, canRedo: true });
    store.redo();
    expect(store.getState().doc.name).toBe("b");
  });

  it("makes one gesture one undo step until it ends", () => {
    const store = new ThemeStore(newDoc("a"));
    store.update(named("b"), "drag");
    store.update(named("c"), "drag");
    store.endGesture();
    store.update(named("d"), "drag");
    store.undo();
    expect(store.getState().doc.name).toBe("c");
    store.undo();
    expect(store.getState().doc.name).toBe("a");
  });

  it("drops the redo branch on a new change", () => {
    const store = new ThemeStore(newDoc("a"));
    store.update(named("b"));
    store.undo();
    store.update(named("c"));
    expect(store.getState().canRedo).toBe(false);
  });

  it("ignores a change that returns the same document", () => {
    const store = new ThemeStore(newDoc("a"));
    const listener = vi.fn();
    store.subscribe(listener);
    store.update((doc) => doc);
    expect(listener).not.toHaveBeenCalled();
    expect(store.getState().canUndo).toBe(false);
  });

  it("keeps at most 100 steps", () => {
    const store = new ThemeStore(newDoc("0"));
    for (let i = 1; i <= 150; i++) store.update(named(String(i)));
    let steps = 0;
    while (store.getState().canUndo) {
      store.undo();
      steps++;
    }
    expect(steps).toBe(100);
    expect(store.getState().doc.name).toBe("50");
  });

  it("clears the history on reset and keeps the snapshot stable between changes", () => {
    const store = new ThemeStore(newDoc("a"));
    store.update(named("b"));
    store.reset(newDoc("z"));
    expect(store.getState()).toMatchObject({ doc: { name: "z" }, canUndo: false, canRedo: false });
    expect(store.getState()).toBe(store.getState());
  });
});
