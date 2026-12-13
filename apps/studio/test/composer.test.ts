import { describe, expect, it } from "vitest";
import {
  addChild,
  duplicate,
  move,
  newNode,
  nodeAt,
  outline,
  readScreen,
  removeAt,
  setProp,
  setText,
} from "../src/state/screen-doc.ts";
import { agentsText, documentFile, htmlFile, reactFile } from "../src/state/screen-export.ts";
import { ALL_SCREENS, inLanguage, SCREENS } from "../src/state/screens.ts";

describe("composer screens", () => {
  it("loads every starter screen as a valid ScreenDocument and translates to Spanish", () => {
    expect(SCREENS).toHaveLength(ALL_SCREENS.length);
    for (const entry of SCREENS) {
      expect(readScreen(entry.doc)).not.toBeNull();
      const es = inLanguage(entry.doc, "es");
      expect(readScreen(es)).not.toBeNull();
    }
  });
});

describe("screen-doc edits", () => {
  it("walks outline rows, adds children, moves siblings, duplicates and removes without invalidating", () => {
    const base = SCREENS[0]?.doc;
    if (!base) throw new Error("expected first screen");
    const rows = outline(base);
    expect(rows.length).toBeGreaterThan(3);
    expect(nodeAt(base, [])).toEqual(base.root);

    const fresh = newNode("badge");
    if (!fresh) throw new Error("expected badge node");
    const added = addChild(base, [], fresh);
    const addedIndex = (added.root.children?.length ?? 1) - 1;
    expect(nodeAt(added, [addedIndex])).toEqual(fresh);

    const movedUp = move(added, [addedIndex], -1);
    expect(nodeAt(movedUp, [addedIndex - 1])).toEqual(fresh);

    const duped = duplicate(added, [addedIndex]);
    expect(duped.root.children?.length).toBe((added.root.children?.length ?? 0) + 1);

    const removed = removeAt(duped, [addedIndex + 1]);
    expect(removed.root.children?.length).toBe(added.root.children?.length);
  });

  it("refuses invalid prop or text values and preserves valid updates", () => {
    const base = SCREENS[0]?.doc;
    if (!base) throw new Error("expected first screen");
    const buttonPath = [0, 3];
    expect(nodeAt(base, buttonPath)).toMatchObject({ component: "button" });
    const updated = setProp(base, buttonPath, "tone", "danger");
    expect(nodeAt(updated, buttonPath)).toMatchObject({ props: { tone: "danger" } });

    // Unknown prop value or control character in text is refused.
    expect(setProp(base, buttonPath, "tone", "invalid-tone")).toBe(base);
    expect(setText(base, [0, 3, 0], "bad\u0007text")).toBe(base);
    const reworded = setText(base, [0, 3, 0], "Continue");
    expect(nodeAt(reworded, [0, 3, 0])).toBe("Continue");
  });
});

describe("screen export", () => {
  it("exports document JSON, safe HTML, React TSX with adapter prop names, and agent guidance", () => {
    const signIn = SCREENS[0]?.doc;
    if (!signIn) throw new Error("expected sign-in screen");
    const doc = documentFile(signIn);
    expect(doc.name).toBe("sign-in.screen.json");
    expect(doc.text).toContain("document.v1.schema.json");

    const html = htmlFile(signIn);
    expect(html.name).toBe("sign-in.html");
    expect(html.text).toContain("bd-button");

    const react = reactFile(signIn);
    expect(react.name).toBe("sign-in.tsx");
    expect(react.text).toContain(
      'import { Button, Card, Checkbox, Field, Stack } from "@design-bedrock/react"',
    );
    expect(react.text).toContain("export function SignIn()");

    const withChecked = setProp(signIn, [0, 2], "checked", true);
    expect(reactFile(withChecked).text).toContain("defaultChecked");

    const agents = agentsText(signIn);
    expect(agents).toContain("parseDocument");
    expect(agents).toContain("manifest.json");
  });
});
