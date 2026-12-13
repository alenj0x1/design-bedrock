// No DOM here: the components must render on a server without touching window or document.
import { SPECS } from "@design-bedrock/specs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Render } from "../src/index.ts";

const examples = SPECS.flatMap((spec) =>
  spec.examples.map((example) => [`${spec.name}/${example.id}`, example.tree] as const),
);

describe("server rendering", () => {
  it("has no DOM in this environment", () => {
    expect(typeof document).toBe("undefined");
  });

  it.each(examples)("%s renders without a DOM", (_, tree) => {
    expect(renderToString(createElement(Render, { node: tree }))).toContain("bd-");
  });
});
