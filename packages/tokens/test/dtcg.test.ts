import { describe, expect, it } from "vitest";
import { toHex } from "../src/color.ts";
import {
  aliasTarget,
  dtcgToRgb,
  flattenTree,
  fontWeightNumber,
  hasControlCharacters,
  isSafeText,
  quoted,
  resolveAll,
  rgbToDtcg,
  SYSTEM_COLORS,
  TokenError,
  type TokenType,
  toTokenMap,
  validateValue,
} from "../src/dtcg.ts";

const color = (hex: string) => ({
  colorSpace: "srgb",
  components: [0.2, 0.4, 0.8],
  hex,
});

const resolveTree = (tree: unknown) => resolveAll(toTokenMap(flattenTree(tree)));

const errorOf = (run: () => unknown): Error => {
  try {
    run();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected an error");
};

/** A tree whose only token sits `levels` names deep: a.a.a… */
const nested = (levels: number): unknown => {
  let node: unknown = { $type: "number", $value: 1 };
  for (let i = 1; i < levels; i++) node = { a: node };
  return { a: node };
};

const EMOJI = "\u{1F600}";
const ESC = String.fromCharCode(27);

const EXTENSION = '$extensions["dev.design-bedrock"]';

/** A tree with one number token `a` and the given design-bedrock extensions on it. */
const withExtensions = (extensions: unknown, type = "number", value: unknown = 1) => ({
  a: { $type: type, $value: value, $extensions: { "dev.design-bedrock": extensions } },
});

describe("quoted", () => {
  it("quotes and escapes text like JSON", () => {
    expect(quoted("a b")).toBe('"a b"');
    expect(quoted('say "hi"\\')).toBe('"say \\"hi\\"\\\\"');
  });

  it("escapes terminal escape sequences and bells", () => {
    expect(quoted("\u001b[31mred\u0007")).toBe('"\\u001b[31mred\\u0007"');
  });

  it("escapes the controls JSON leaves alone: DEL, C1, separators and bidi", () => {
    expect(quoted("\u007f\u009b\u2028\u2029\u202e\u2066")).toBe(
      '"\\u007f\\u009b\\u2028\\u2029\\u202e\\u2066"',
    );
    expect(quoted("caf\u00e9 \u2192")).toBe('"caf\u00e9 \u2192"');
  });

  it("escapes unpaired surrogates", () => {
    expect(quoted("\ud800")).toBe('"\\ud800"');
  });

  it("cuts text to 60 characters", () => {
    expect(quoted("x".repeat(60))).toBe(`"${"x".repeat(60)}"`);
    expect(quoted("x".repeat(61))).toBe(`"${"x".repeat(60)}\u2026"`);
    expect(quoted("x".repeat(10_000_000))).toHaveLength(63);
  });

  it("counts characters, so it never splits an emoji", () => {
    expect(quoted(EMOJI.repeat(61))).toBe(`"${EMOJI.repeat(60)}\u2026"`);
  });
});

describe("hasControlCharacters", () => {
  it.each([
    ["a NUL", "a\u0000"],
    ["a line break", "a\nb"],
    ["a tab", "a\tb"],
    ["an escape", "\u001b[2J"],
    ["DEL", "a\u007f"],
    ["a C1 control", "a\u0085b"],
    ["the C1 CSI", "a\u009b31m"],
    ["a line separator", "a\u2028b"],
    ["a paragraph separator", "a\u2029b"],
    ["a bidi embedding", "a\u202ab"],
    ["a bidi override", "a\u202eb"],
    ["a bidi isolate", "a\u2066b"],
    ["a pop directional isolate", "a\u2069b"],
  ])("finds %s", (_, text) => {
    expect(hasControlCharacters(text)).toBe(true);
  });

  it("accepts ordinary text in any script", () => {
    expect(
      hasControlCharacters(
        `Caf\u00e9 \u65e5\u672c ${EMOJI} \u0627\u0644\u0639\u0631\u0628\u064a\u0629`,
      ),
    ).toBe(false);
  });
});

describe("isSafeText", () => {
  it("accepts text up to the limit, counted in code points", () => {
    expect(isSafeText("x".repeat(10), 10)).toBe(true);
    expect(isSafeText(EMOJI.repeat(10), 10)).toBe(true);
  });

  it.each([
    ["a number", 5],
    ["an empty text", ""],
    ["a blank text", " \u00a0 "],
    ["a text over the limit", "x".repeat(11)],
    ["emoji over the limit", EMOJI.repeat(11)],
    ["a huge text", "x".repeat(10_000_000)],
    ["a line break", "a\nb"],
    ["a C1 control", "a\u009bb"],
    ["a bidi override", "a\u202eb"],
    ["an unpaired surrogate", "a\ud800"],
  ])("rejects %s", (_, value) => {
    expect(isSafeText(value, 10)).toBe(false);
  });
});

describe("flattenTree", () => {
  it("lists tokens with their own type and their nearest group's", () => {
    const tokens = flattenTree({
      space: { $type: "dimension", small: { $value: { value: 4, unit: "px" } } },
      brand: { primary: { $type: "color", $value: color("#3366cc"), $description: "Main" } },
    });
    expect(tokens).toEqual([
      {
        path: "space.small",
        type: undefined,
        groupType: "dimension",
        value: { value: 4, unit: "px" },
        description: undefined,
      },
      {
        path: "brand.primary",
        type: "color",
        groupType: undefined,
        value: color("#3366cc"),
        description: "Main",
      },
    ]);
  });

  it("accepts $extensions, $deprecated and descriptions on groups and tokens", () => {
    const tokens = flattenTree({
      a: {
        $description: "Group",
        $extensions: { "com.example": { any: ["thing"] } },
        $deprecated: true,
        b: {
          $type: "number",
          $value: 1,
          $description: `${"x".repeat(299)}.`,
          $extensions: {},
          $deprecated: "Use c instead.",
        },
        c: { $type: "number", $value: 2, $deprecated: false, $description: EMOJI.repeat(300) },
        d: { $type: "number", $value: 3, $description: "Not </script> but text." },
      },
    });
    expect(tokens.map((t) => t.path)).toEqual(["a.b", "a.c", "a.d"]);
  });

  it.each([
    [{ "a.b": { $value: 1, $type: "number" } }, 'invalid name "a.b"'],
    [{ "a b": { $value: 1, $type: "number" } }, 'invalid name "a b"'],
    [
      { ["a".repeat(101)]: { $value: 1, $type: "number" } },
      `invalid name "${"a".repeat(60)}\u2026"`,
    ],
    [{ a: { $value: 1, $type: "number", value: 2 } }, 'unknown token property "value"'],
    [{ a: { $kind: "x" } }, 'unknown group property "$kind"'],
    [{ a: { $value: [], $type: "shadow" } }, 'unsupported $type "shadow"'],
    [{ a: { $value: 1, $type: 5 } }, "unsupported $type (supported: color,"],
    [{ a: 5 }, "expected a group or a token object"],
    [{ $value: 1 }, "root of a token file must be a group"],
  ])("rejects %j", (tree, message) => {
    expect(() => flattenTree(tree)).toThrow(message);
  });

  it.each([
    ["$root in a group", { radius: { $root: { $value: 1 }, $type: "number" } }, "$root"],
    ["$extends on a group", { a: { $extends: "{b}" }, b: {} }, "$extends"],
    ["$ref on a group", { a: { $ref: "#/b" } }, "$ref"],
    ["$ref on a token", { a: { $type: "number", $value: 1, $ref: "#/b" } }, "$ref"],
  ])("says %s is not supported", (_, tree, key) => {
    expect(() => flattenTree(tree)).toThrow(`"${key}" is not supported in design-bedrock themes`);
  });

  it.each([
    ["$extensions as a number on a token", { a: { $type: "number", $value: 1, $extensions: 5 } }],
    ["$extensions as a list on a group", { a: { $extensions: [] } }],
    ["$extensions as null", { a: { $extensions: null } }],
  ])("rejects %s", (_, tree) => {
    expect(() => flattenTree(tree)).toThrow("a: $extensions must be an object");
  });

  it.each([
    ["a number", 1],
    ["null", null],
    ["an empty reason", ""],
    ["a reason with a line break", "Old\nnew"],
    ["a reason of 301 characters", "x".repeat(301)],
  ])("rejects $deprecated as %s", (_, deprecated) => {
    expect(() =>
      flattenTree({ a: { $type: "number", $value: 1, $deprecated: deprecated } }),
    ).toThrow("a: $deprecated must be true, false or a reason");
    expect(() => flattenTree({ a: { $deprecated: deprecated } })).toThrow("a: $deprecated");
  });

  it.each([
    ["a number", 5],
    ["an empty text", ""],
    ["a blank text", "   "],
    ["301 characters", "x".repeat(301)],
    ["301 emoji", EMOJI.repeat(301)],
    ["a line break", "One\nTwo"],
    ["an escape sequence", "\u001b[2J"],
    ["a C1 control", "a\u0085b"],
    ["a bidi override", "safe\u202eexe.txt"],
    ["an unpaired surrogate", "a\udc00"],
  ])("rejects a $description with %s", (_, description) => {
    expect(() =>
      flattenTree({ a: { $type: "number", $value: 1, $description: description } }),
    ).toThrow("a: $description must be text of 1 to 300 characters");
    expect(() => flattenTree({ a: { $description: description } })).toThrow("a: $description");
  });

  it("never echoes control characters from a key", () => {
    const error = errorOf(() => flattenTree({ "a\u001b[2J\u202e": {} }));
    expect(error.message).toContain('invalid name "a\\u001b[2J\\u202e"');
    expect(hasControlCharacters(error.message)).toBe(false);
    const unknown = errorOf(() => flattenTree({ a: { "$x\u0007": 1 } }));
    expect(hasControlCharacters(unknown.message)).toBe(false);
  });

  it.each([
    ["a $type", { a: { $type: "color" } }],
    ["a $description", { a: { $description: "Brand color" } }],
    ["a value without its $", { a: { $type: "number", value: 4 } }],
    ["a value under another name", { a: { $type: "number", $description: "Gap", b: 4 } }],
  ])("says the $value is missing from a token with %s", (_, tree) => {
    expect(() => flattenTree(tree)).toThrow(
      'a: has no $value: a token keeps its value in "$value", and a group holds tokens or groups',
    );
  });

  it("still reads groups with a $type or a $description", () => {
    const tree = {
      $description: "Root",
      a: { $type: "number", $description: "Numbers", b: { $value: 1 }, c: { d: { $value: 2 } } },
      e: {},
    };
    expect(flattenTree(tree).map((t) => t.path)).toEqual(["a.b", "a.c.d"]);
  });

  it("accepts names up to 100 characters", () => {
    expect(flattenTree({ ["a".repeat(100)]: { $type: "number", $value: 1 } })).toHaveLength(1);
  });

  it("accepts 32 levels of nesting and rejects 33", () => {
    expect(flattenTree(nested(32))).toHaveLength(1);
    expect(() => flattenTree(nested(33))).toThrow("is nested too deeply (at most 32 levels)");
  });

  it("stops a deeply nested tree with a TokenError, not a stack overflow", () => {
    expect(() => flattenTree(nested(5000))).toThrow(TokenError);
  });

  it("accepts 2000 tokens and groups in one tree and rejects more", () => {
    const wide = (count: number) =>
      Object.fromEntries(
        Array.from({ length: count }, (_, i) => [`t${i}`, { $type: "number", $value: i }]),
      );
    // The root group counts too.
    expect(flattenTree(wide(1999))).toHaveLength(1999);
    expect(() => flattenTree(wide(2000))).toThrow("holds at most 2000 tokens and groups");
  });
});

describe("design-bedrock extensions", () => {
  const tree = {
    palette: {
      $type: "color",
      gray: {
        "0": { $value: { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" } },
        "950": { $value: { colorSpace: "srgb", components: [0, 0, 0], hex: "#000000" } },
      },
    },
    color: {
      text: {
        $type: "color",
        $value: "{palette.gray.0}",
        $extensions: {
          "com.example": { anything: true },
          "dev.design-bedrock": {
            forcedColors: "CanvasText",
            contrastMore: "{palette.gray.950}",
          },
        },
      },
    },
    border: {
      $type: "dimension",
      width: {
        $value: { value: 1, unit: "px" },
        $extensions: { "dev.design-bedrock": { contrastMore: { value: 2, unit: "px" } } },
      },
    },
    motion: {
      $type: "duration",
      fast: {
        $value: { value: 150, unit: "ms" },
        $extensions: { "dev.design-bedrock": { reducedMotion: { value: 0, unit: "ms" } } },
      },
    },
  };

  it("reads them, ignores other vendors' keys and carries them to the token map", () => {
    const raws = flattenTree(tree);
    expect(raws.find((t) => t.path === "color.text")?.extensions).toEqual({
      forcedColors: "CanvasText",
      contrastMore: "{palette.gray.950}",
    });
    expect(raws.find((t) => t.path === "palette.gray.0")).not.toHaveProperty("extensions");
    const map = toTokenMap(raws);
    expect(map.get("motion.fast")?.extensions).toEqual({ reducedMotion: { value: 0, unit: "ms" } });
    expect(() => resolveAll(map)).not.toThrow();
  });

  it("keeps an empty object, so a theme can clear a token's extensions", () => {
    expect(flattenTree(withExtensions({}))[0]?.extensions).toEqual({});
  });

  it("accepts every system color", () => {
    for (const forcedColors of SYSTEM_COLORS) {
      expect(() =>
        resolveTree(withExtensions({ forcedColors }, "color", color("#3366cc"))),
      ).not.toThrow();
    }
  });

  it.each([
    ["a number", 5],
    ["a list", []],
    ["null", null],
    ["text", "Highlight"],
  ])("rejects the extension as %s", (_, extensions) => {
    expect(() => flattenTree(withExtensions(extensions))).toThrow(
      `a: ${EXTENSION} must be an object with forcedColors, reducedMotion or contrastMore`,
    );
  });

  it.each(["forcedColor", "contrastLess", "reduceMotion", "$value", "__proto__"])(
    "names the unknown key %j",
    (key) => {
      const extensions = JSON.parse(`{${JSON.stringify(key)}: 1}`);
      expect(() => flattenTree(withExtensions(extensions))).toThrow(
        `a: ${EXTENSION}: ${quoted(key)} is not a design-bedrock extension (use forcedColors, reducedMotion or contrastMore)`,
      );
    },
  );

  it("never echoes control characters from an unknown key", () => {
    const error = errorOf(() => flattenTree(withExtensions({ [`x${ESC}[2J`]: 1 })));
    expect(error.message).toContain('"x\\u001b[2J" is not a design-bedrock extension');
    expect(hasControlCharacters(error.message)).toBe(false);
  });

  it.each([
    ["an unknown system color", "Purple", '"Purple" is not a system color; use one of Canvas,'],
    ["a system color in the wrong case", "canvastext", '"canvastext" is written "CanvasText"; use'],
    ["a number", 3, "use one of Canvas, CanvasText,"],
    ["a declaration", "Canvas; } body { color: red", '"Canvas; } body { color: red" is not'],
  ])("rejects forcedColors as %s", (_, forcedColors, message) => {
    expect(() => flattenTree(withExtensions({ forcedColors }, "color"))).toThrow(
      `a: ${EXTENSION}.forcedColors: ${message}`,
    );
  });

  it("rejects the extension on a group", () => {
    expect(() =>
      flattenTree({
        a: { $extensions: { "dev.design-bedrock": { forcedColors: "Canvas" } }, b: {} },
      }),
    ).toThrow(`a: ${EXTENSION} goes on a token, next to its $value; a group cannot hold it`);
  });

  it("accepts other vendors' keys on a group", () => {
    expect(() => flattenTree({ a: { $extensions: { "com.example": 1 }, b: {} } })).not.toThrow();
  });

  it("accepts forcedColors only on color tokens", () => {
    expect(() => resolveTree(withExtensions({ forcedColors: "Highlight" }))).toThrow(
      `a: ${EXTENSION}.forcedColors only applies to color tokens, and this is a number token`,
    );
  });

  it.each([
    [
      "dimension",
      { value: 1, unit: "px" },
      "contrastMore",
      { value: 2, unit: "em" },
      "a dimension is",
    ],
    [
      "duration",
      { value: 1, unit: "ms" },
      "reducedMotion",
      { value: -1, unit: "ms" },
      "a duration is",
    ],
    ["number", 1, "reducedMotion", "fast", "must be a number from"],
    ["color", color("#3366cc"), "contrastMore", { value: 1, unit: "px" }, "unknown color property"],
  ])(
    "checks a literal for a %s token against its type",
    (type, value, variant, literal, message) => {
      expect(() => resolveTree(withExtensions({ [variant]: literal }, type, value))).toThrow(
        `a: ${EXTENSION}.${variant}: ${message}`,
      );
    },
  );

  it("gives the clearer messages inside an extension too", () => {
    expect(() =>
      resolveTree(withExtensions({ contrastMore: "#7c3aed" }, "color", color("#3366cc"))),
    ).toThrow(`a: ${EXTENSION}.contrastMore: a color is an object, not text: write {`);
  });

  it("names an alias to a token that does not exist", () => {
    expect(() => resolveTree(withExtensions({ reducedMotion: "{motion.none}" }))).toThrow(
      `a: ${EXTENSION}.reducedMotion references unknown token {motion.none}`,
    );
  });

  it("names an alias to a token of another type", () => {
    const tree = {
      ...withExtensions({ contrastMore: "{d}" }),
      d: { $type: "dimension", $value: { value: 1, unit: "px" } },
    };
    expect(() => resolveTree(tree)).toThrow(
      `a: ${EXTENSION}.contrastMore references {d}, which is dimension; a number token needs a number`,
    );
  });

  it("finds an alias that leads back to the token itself", () => {
    const tree = {
      n: {
        $type: "number",
        a: { $value: 1, $extensions: { "dev.design-bedrock": { contrastMore: "{n.b}" } } },
        b: { $value: "{n.a}" },
      },
    };
    expect(() => resolveTree(tree)).toThrow(
      `n.a: ${EXTENSION}.contrastMore makes a circular reference under (prefers-contrast: more): n.a → n.b → n.a; point it at a token that does not lead back to n.a`,
    );
  });

  it("finds an alias to the token itself", () => {
    expect(() => resolveTree(withExtensions({ reducedMotion: "{a}" }))).toThrow(
      `a: ${EXTENSION}.reducedMotion makes a circular reference under (prefers-reduced-motion: reduce): a → a`,
    );
  });

  it("finds a loop made by two variants", () => {
    const tree = {
      n: {
        $type: "number",
        a: { $value: 1, $extensions: { "dev.design-bedrock": { contrastMore: "{n.b}" } } },
        b: { $value: 2, $extensions: { "dev.design-bedrock": { contrastMore: "{n.a}" } } },
      },
    };
    expect(() => resolveTree(tree)).toThrow("circular reference under (prefers-contrast: more)");
  });

  it("allows a variant that points at a token whose usual value leads to it", () => {
    const tree = {
      n: {
        $type: "number",
        a: { $value: 1, $extensions: { "dev.design-bedrock": { contrastMore: "{n.b}" } } },
        b: { $value: 2, $extensions: { "dev.design-bedrock": { reducedMotion: "{n.a}" } } },
      },
    };
    expect(() => resolveTree(tree)).not.toThrow();
  });
});

describe("toTokenMap", () => {
  it("takes an alias's type from the token it points to", () => {
    const map = toTokenMap(
      flattenTree({
        size: { $type: "dimension", base: { $value: { value: 1, unit: "rem" } } },
        gap: { $value: "{size.base}" },
      }),
    );
    expect(map.get("gap")?.type).toBe("dimension");
  });

  it("prefers the referenced token's type to the group's (DTCG 2025.10)", () => {
    const tree = {
      size: { $type: "dimension", base: { $value: { value: 1, unit: "rem" } } },
      brand: {
        $type: "color",
        primary: { $value: color("#3366cc") },
        "border-width": { $value: "{size.base}" },
      },
    };
    const map = toTokenMap(flattenTree(tree));
    expect(map.get("brand.border-width")?.type).toBe("dimension");
    expect(map.get("brand.primary")?.type).toBe("color");
    expect(resolveAll(map).get("brand.border-width")).toEqual({
      type: "dimension",
      value: { value: 1, unit: "rem" },
    });
  });

  it("follows a chain of references for the type", () => {
    const map = toTokenMap(
      flattenTree({
        size: { $type: "dimension", base: { $value: { value: 1, unit: "rem" } } },
        brand: { $type: "color", a: { $value: "{brand.b}" }, b: { $value: "{size.base}" } },
      }),
    );
    expect(map.get("brand.a")?.type).toBe("dimension");
  });

  it("prefers the token's own $type to the referenced token's", () => {
    const tree = {
      size: { $type: "dimension", base: { $value: { value: 1, unit: "rem" } } },
      n: { $type: "number", $value: "{size.base}" },
    };
    expect(toTokenMap(flattenTree(tree)).get("n")?.type).toBe("number");
    expect(() => resolveTree(tree)).toThrow("is a number token but references {size.base}");
  });

  it("takes the type of a referenced token defined elsewhere", () => {
    const shared = toTokenMap(
      flattenTree({ size: { $type: "dimension", base: { $value: { value: 1, unit: "rem" } } } }),
    );
    const map = toTokenMap(
      flattenTree({ brand: { $type: "color", "border-width": { $value: "{size.base}" } } }),
      shared,
    );
    expect(map.get("brand.border-width")?.type).toBe("dimension");
  });

  it("asks for a type when it cannot find one", () => {
    expect(() => toTokenMap(flattenTree({ gap: { $value: 4 } }))).toThrow("has no $type");
  });

  it("names the token when a reference points nowhere and no group gives a type", () => {
    expect(() => toTokenMap(flattenTree({ brand: { a: { $value: "{missing}" } } }))).toThrow(
      "brand.a: references unknown token {missing}",
    );
  });

  it("takes the group's type for a reference to a token it does not know yet", () => {
    const tree = { color: { $type: "color", ring: { $value: "{palette.accent.600}" } } };
    expect(toTokenMap(flattenTree(tree)).get("color.ring")?.type).toBe("color");
    expect(() => resolveTree(tree)).toThrow("references unknown token {palette.accent.600}");
  });

  it("finds a token that references itself", () => {
    expect(() => toTokenMap(flattenTree({ a: { $value: "{a}" } }))).toThrow(
      "circular reference: a \u2192 a",
    );
  });

  it("rejects a token defined twice", () => {
    const raws = flattenTree({ a: { $type: "number", $value: 1 } });
    expect(() => toTokenMap([...raws, ...raws])).toThrow("defined more than once");
  });
});

describe("resolveAll", () => {
  it("follows chains of aliases", () => {
    const resolved = resolveTree({
      number: {
        $type: "number",
        a: { $value: 1.5 },
        b: { $value: "{number.a}" },
        c: { $value: "{number.b}" },
      },
    });
    expect(resolved.get("number.c")).toEqual({ type: "number", value: 1.5 });
  });

  it("finds circular references", () => {
    expect(() =>
      resolveTree({ n: { $type: "number", a: { $value: "{n.b}" }, b: { $value: "{n.a}" } } }),
    ).toThrow("circular reference");
  });

  it("finds references to tokens that do not exist", () => {
    expect(() => resolveTree({ n: { $type: "number", a: { $value: "{n.missing}" } } })).toThrow(
      "references unknown token {n.missing}",
    );
  });

  it("finds aliases to a token of another type", () => {
    expect(() =>
      resolveTree({
        n: { $type: "number", $value: 1 },
        d: { $type: "dimension", $value: "{n}" },
      }),
    ).toThrow("is a dimension token but references {n}, which is number");
  });
});

describe("validateValue", () => {
  const valid: [TokenType, unknown][] = [
    ["color", color("#3366cc")],
    ["color", color("#3366CC")],
    ["color", { colorSpace: "srgb", components: ["none", 0, 1], alpha: 0.5 }],
    ["dimension", { value: 0.5, unit: "rem" }],
    ["dimension", { value: 1_000_000, unit: "px" }],
    ["dimension", { value: -1_000_000, unit: "px" }],
    ["duration", { value: 120, unit: "ms" }],
    ["duration", { value: 1_000_000, unit: "ms" }],
    ["fontFamily", "Inter"],
    ["fontFamily", ["Inter", "sans-serif"]],
    ["fontFamily", "x".repeat(100)],
    ["fontFamily", "Noto Sans \u65e5\u672c\u8a9e"],
    ["fontWeight", 600],
    ["fontWeight", "semi-bold"],
    ["cubicBezier", [0.2, 0, 0, 1]],
    ["cubicBezier", [0.3, -0.5, 0.7, 1.5]],
    ["cubicBezier", [0, -1_000_000, 1, 1_000_000]],
    ["number", 0.4],
    ["number", -1_000_000],
  ];
  it.each(valid)("accepts a %s like %j", (type, value) => {
    expect(() => validateValue(type, value, "t")).not.toThrow();
  });

  const invalid: [TokenType, unknown][] = [
    ["color", "#3366cc"],
    ["color", { colorSpace: "display-p3", components: [1, 0, 0] }],
    ["color", { colorSpace: "srgb", components: [1, 0] }],
    ["color", { colorSpace: "srgb", components: [1.2, 0, 0] }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], alpha: 2 }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], hex: "red" }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], hex: "#f00" }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], hex: "#ff0000ff" }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], hex: "#ff000g" }],
    ["color", { colorSpace: "srgb", components: [1, 0, 0], name: "red" }],
    ["dimension", { value: 4, unit: "em" }],
    ["dimension", "4px"],
    ["dimension", { value: Number.NaN, unit: "px" }],
    ["dimension", { value: 1e305, unit: "px" }],
    ["dimension", { value: -1_000_001, unit: "px" }],
    ["duration", { value: -1, unit: "ms" }],
    ["duration", { value: 1e7, unit: "s" }],
    ["fontFamily", ""],
    ["fontFamily", []],
    ["fontFamily", ["Inter\nX"]],
    ["fontFamily", ["x".repeat(101)]],
    ["fontFamily", "Inter\u0085"],
    ["fontFamily", ["Inter", "\u202eevil"]],
    ["fontWeight", 0],
    ["fontWeight", "heaviest"],
    ["cubicBezier", [1.2, 0, 0, 1]],
    ["cubicBezier", [0, 0, 1]],
    ["cubicBezier", [0, 1e305, 1, 1]],
    ["cubicBezier", [0, 0, 1, Number.NEGATIVE_INFINITY]],
    ["number", "1"],
    ["number", Number.POSITIVE_INFINITY],
    ["number", 1e305],
    ["number", 1_000_001],
  ];
  it.each(invalid)("rejects a %s like %j", (type, value) => {
    expect(() => validateValue(type, value, "t")).toThrow(/^t: /);
  });

  it.each(["toString", "constructor", "__proto__", "hasOwnProperty", "valueOf"])(
    "rejects the font weight %j, a name every object has",
    (keyword) => {
      expect(() => validateValue("fontWeight", keyword, "t")).toThrow("t: a font weight is");
      expect(fontWeightNumber(keyword)).toBe(400);
    },
  );

  it.each([
    ["color", "palette.gray.900"],
    ["dimension", "space.4"],
    ["duration", "motion.duration.fast"],
    ["number", "opacity.disabled"],
    ["fontWeight", "font.weight.bold"],
    ["cubicBezier", "motion.easing.standard-2"],
  ] as const)("asks whether a %s written as %j is an alias", (type, path) => {
    expect(() => validateValue(type, path, "t")).toThrow(
      `t: "${path}" is text, not a ${type}; did you mean "{${path}}"?`,
    );
  });

  it.each(["1.5", "4px", "red", "#fff.a", "a..b", "a.b;c"])(
    "does not read %j as a path",
    (text) => {
      expect(errorOf(() => validateValue("number", text, "t")).message).not.toContain(
        "did you mean",
      );
    },
  );

  it.each([
    ["#7c3aed", '{"colorSpace":"srgb","components":[0.4863,0.2275,0.9294],"hex":"#7c3aed"}'],
    ["#7C3AED", '{"colorSpace":"srgb","components":[0.4863,0.2275,0.9294],"hex":"#7c3aed"}'],
    ["#fff", '{"colorSpace":"srgb","components":[1,1,1],"hex":"#ffffff"}'],
    ["#00000080", '{"colorSpace":"srgb","components":[0,0,0],"alpha":0.502,"hex":"#000000"}'],
  ])("writes the color object to use instead of %j", (hex, object) => {
    expect(() => validateValue("color", hex, "t")).toThrow(
      `t: a color is an object, not text: write ${object}`,
    );
    expect(() => validateValue("color", JSON.parse(object), "t")).not.toThrow();
  });

  it.each(["#3366cc; color: red", "#ggg", "rgb(0, 0, 0)", `#fff${ESC}`])(
    "does not echo %j, which is not a hex color",
    (text) => {
      expect(errorOf(() => validateValue("color", text, "t")).message).toBe(
        't: a color is an object such as {"colorSpace": "srgb", "components": [0.2, 0.4, 0.8], "hex": "#3366cc"}, not text',
      );
    },
  );

  it.each([
    ["Inter, sans-serif", '["Inter", "sans-serif"]'],
    ["'Helvetica Neue', Arial,", '["Helvetica Neue", "Arial"]'],
    [["Inter, Roboto", "sans-serif"], '["Inter", "Roboto", "sans-serif"]'],
    [`A${ESC}, B`, '["A\\u001b", "B"]'],
  ])("suggests the list form for the font family %j", (value, list) => {
    const error = errorOf(() => validateValue("fontFamily", value, "t"));
    expect(error.message).toBe(
      `t: each font family is its own name: write them as a list, such as ${list}`,
    );
    expect(hasControlCharacters(error.message)).toBe(false);
  });

  it("accepts up to 32 font family names and rejects 33", () => {
    expect(() => validateValue("fontFamily", Array(32).fill("Inter"), "t")).not.toThrow();
    expect(() => validateValue("fontFamily", Array(33).fill("Inter"), "t")).toThrow(
      "t: a font family list holds at most 32 names; this one has 33",
    );
    expect(() => validateValue("fontFamily", Array(1_000_000).fill(1), "t")).toThrow(
      "t: a font family list holds at most 32 names; this one has 1000000",
    );
  });

  it("says which part of a color to fix when hex and components disagree", () => {
    const value = { colorSpace: "srgb", components: [0, 0, 1], hex: "#FF0000" };
    expect(() => validateValue("color", value, "t")).toThrow(
      't: hex "#FF0000" does not match components [0,0,1], which make "#0000ff": if the components are right, change hex to "#0000ff"; if hex is right, fix the components',
    );
  });

  it("names an unknown color property without echoing control characters", () => {
    const error = errorOf(() =>
      validateValue("color", { colorSpace: "srgb", components: [0, 0, 0], "x\u001b": 1 }, "t"),
    );
    expect(error.message).toBe('t: unknown color property "x\\u001b"');
  });
});

describe("fontWeightNumber", () => {
  it("reads keywords and numbers", () => {
    expect(fontWeightNumber("bold")).toBe(700);
    expect(fontWeightNumber("extra-black")).toBe(950);
    expect(fontWeightNumber(450)).toBe(450);
  });
});

describe("rgbToDtcg", () => {
  it("writes a hex that agrees with the rounded components", () => {
    const value = rgbToDtcg({ r: 128.5 / 255, g: 0, b: 1, alpha: 1 });
    expect(value).toEqual({ colorSpace: "srgb", components: [0.5039, 0, 1], hex: "#8000ff" });
    expect(toHex(dtcgToRgb(value))).toBe(value.hex);
    expect(() => validateValue("color", value, "t")).not.toThrow();
  });

  it("keeps alpha out of the hex", () => {
    expect(rgbToDtcg({ r: 1, g: 1, b: 1, alpha: 0.5 })).toEqual({
      colorSpace: "srgb",
      components: [1, 1, 1],
      alpha: 0.5,
      hex: "#ffffff",
    });
  });
});

describe("aliasTarget", () => {
  it("recognizes only whole aliases", () => {
    expect(aliasTarget("{color.text.default}")).toBe("color.text.default");
    expect(aliasTarget("{color..text}")).toBeUndefined();
    expect(aliasTarget("x {a}")).toBeUndefined();
    expect(aliasTarget(3)).toBeUndefined();
  });

  it("reads aliases of up to 300 characters", () => {
    expect(aliasTarget(`{${"a".repeat(298)}}`)).toBe("a".repeat(298));
    expect(aliasTarget(`{${"a".repeat(299)}}`)).toBeUndefined();
  });

  it("ignores a huge alias instead of overflowing the regex", () => {
    expect(aliasTarget(`{${"a.".repeat(5_000_000)}a}`)).toBeUndefined();
  });
});
