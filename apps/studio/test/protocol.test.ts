import { describe, expect, it } from "vitest";
import { readFromPreview, readToPreview } from "../src/preview/protocol.ts";

const theme = {
  type: "theme",
  seq: 1,
  doc: { name: "x" },
  mode: "dark",
  lang: "es",
  reducedMotion: false,
};

describe("readToPreview", () => {
  it("accepts a theme message and copies only its known keys", () => {
    expect(readToPreview({ ...theme, css: "body{}" })).toEqual(theme);
  });

  it.each([
    null,
    "theme",
    [],
    { ...theme, type: "css" },
    { ...theme, seq: 1.5 },
    { ...theme, seq: "1" },
    { ...theme, mode: "both" },
    { ...theme, lang: "fr" },
    { ...theme, reducedMotion: "no" },
  ])("refuses %j", (value) => {
    expect(readToPreview(value)).toBeNull();
  });
});

describe("readFromPreview", () => {
  it("accepts the three replies", () => {
    expect(readFromPreview({ type: "ready" })).toEqual({ type: "ready" });
    expect(readFromPreview({ type: "applied", seq: 2, ms: 3 })).toEqual({
      type: "applied",
      seq: 2,
      ms: 3,
    });
    expect(readFromPreview({ type: "failed", seq: 2, message: "bad" })).toEqual({
      type: "failed",
      seq: 2,
      message: "bad",
    });
  });

  it("cuts long failure messages", () => {
    const reply = readFromPreview({ type: "failed", seq: 1, message: "x".repeat(1000) });
    expect(reply?.type === "failed" ? reply.message.length : 0).toBe(300);
  });

  it.each([
    null,
    { type: "applied", seq: 1 },
    { type: "applied", seq: -0.5, ms: 1 },
    { type: "failed", seq: 1, message: 4 },
    { type: "other", seq: 1 },
  ])("refuses %j", (value) => {
    expect(readFromPreview(value)).toBeNull();
  });
});

describe("mark messages", () => {
  it("accepts a pair of color paths, or null, and copies only the paths", () => {
    const pair = { foreground: "color.accent.on-solid", background: "color.bg.subtle-hover" };
    expect(readToPreview({ type: "mark", pair: { ...pair, selector: "*" } })).toEqual({
      type: "mark",
      pair,
    });
    expect(readToPreview({ type: "mark", pair: null })).toEqual({ type: "mark", pair: null });
  });

  it.each([
    { foreground: "body", background: "color.bg.canvas" },
    { foreground: "color.text.default", background: ".pv-btn" },
    { foreground: "color.text.default", background: "color.bg.canvas, *" },
    { foreground: "color.Text.default", background: "color.bg.canvas" },
    { foreground: `color.${"a".repeat(70)}`, background: "color.bg.canvas" },
    { foreground: "color.text.default" },
    "color.text.default",
    undefined,
  ])("refuses %j", (pair) => {
    expect(readToPreview({ type: "mark", pair })).toBeNull();
  });
});
