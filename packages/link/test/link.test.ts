import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { buildTheme } from "../../tokens/src/index.ts";
import { fromBase64Url, nestingDepth, toBase64Url } from "../src/encoding.ts";
import {
  CURRENT_FORMAT,
  decodeLink,
  encodeLink,
  LinkError,
  type LinkErrorCode,
  linkUrl,
  MAX_FRAGMENT,
  MAX_NESTING,
} from "../src/index.ts";

const SMALL = {
  name: "Acme",
  colors: { accent: "#7c3aed" },
  tokens: { radius: { md: { $value: { value: 6, unit: "px" } } } },
};

/** Written by format 1 on 2026-12-06. Every published format stays readable: never change these. */
const MUSEUM = {
  z: "t=1.z.eJyrVirJSM1NVbKqVspLBNFKjsm5qUo6Ssn5OflFxSDxxOTk1LwSJSslZfNk48TUFKXa2loA8wcR2Q",
  b: "t=1.b.eyJ0aGVtZSI6eyJuYW1lIjoiQWNtZSIsImNvbG9ycyI6eyJhY2NlbnQiOiIjN2MzYWVkIn19fQ",
};

/** Written by format 2 on 2026-12-13: a theme and a screen document. Never change these. */
const MUSEUM_2 = {
  z: "t=2.z.eJw9jbEKAjEQRH9FxjaNWAjp_AZLsYibxQsku0du75oj_34kitXAm-HNDpu4MPwOCT1xp8JwIM1al84DEYvB43yja-CI1hyi0loG3rFxXZIK_MXBkuVueaSPnJLAoaqOFWmZVb6m92qmvZyrzuNkCzWF0S2aU4SDqXTR77050JRyrCzwz7_-1Vo7AI4ZQO8",
  b: "t=2.b.eyJ0aGVtZSI6eyJuYW1lIjoiQWNtZSIsImNvbG9ycyI6eyJhY2NlbnQiOiIjN2MzYWVkIn19LCJkb2N1bWVudCI6eyJ2ZXJzaW9uIjoxLCJ0aXRsZSI6IlNpZ24gaW4iLCJyb290Ijp7ImNvbXBvbmVudCI6ImJ1dHRvbiIsInByb3BzIjp7InZhcmlhbnQiOiJzb2xpZCIsInRvbmUiOiJhY2NlbnQifSwiY2hpbGRyZW4iOlsiU2lnbiBpbiJdfX19",
};

const SCREEN = {
  version: 1,
  title: "Sign in",
  root: {
    component: "button",
    props: { variant: "solid", tone: "accent" },
    children: ["Sign in"],
  },
};

// Built from code points, so no invisible character sits in this file.
const RLO = String.fromCodePoint(0x202e);
const NEL = String.fromCodePoint(0x85);
const BOM = String.fromCodePoint(0xfeff);

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

async function rejects(input: string, code: LinkErrorCode): Promise<LinkError> {
  try {
    await decodeLink(input);
  } catch (error) {
    expect(error).toBeInstanceOf(LinkError);
    expect((error as LinkError).code).toBe(code);
    return error as LinkError;
  }
  throw new Error(`decodeLink accepted ${input.slice(0, 80)}`);
}

describe("encodeLink and decodeLink", () => {
  it("round-trips a theme with either codec, in format 1", async () => {
    for (const codec of ["z", "b"] as const) {
      const param = await encodeLink({ theme: SMALL }, { codec });
      expect(param.startsWith(`t=1.${codec}.`)).toBe(true);
      expect(await decodeLink(param)).toEqual({ theme: SMALL });
    }
  });

  it("round-trips a theme and a screen document in format 2", async () => {
    expect(CURRENT_FORMAT).toBe(2);
    for (const codec of ["z", "b"] as const) {
      const param = await encodeLink({ theme: SMALL, document: SCREEN }, { codec });
      expect(param.startsWith(`t=2.${codec}.`)).toBe(true);
      expect(await decodeLink(param)).toEqual({ theme: SMALL, document: SCREEN });
    }
  });

  it("writes a theme without a document exactly as format 1 did", async () => {
    expect(await encodeLink({ theme: { name: "Acme", colors: { accent: "#7c3aed" } } })).toBe(
      MUSEUM.z,
    );
  });

  it("keeps a small theme short", async () => {
    const param = await encodeLink({ theme: SMALL });
    expect(param.length).toBeLessThan(160);
  });

  it("reads every published format", async () => {
    const theme = { name: "Acme", colors: { accent: "#7c3aed" } };
    expect(await decodeLink(MUSEUM.z)).toEqual({ theme });
    expect(await decodeLink(MUSEUM.b)).toEqual({ theme });
    expect(await decodeLink(MUSEUM_2.z)).toEqual({ theme, document: SCREEN });
    expect(await decodeLink(MUSEUM_2.b)).toEqual({ theme, document: SCREEN });
  });

  it("reads links written with zlib in another language", async () => {
    const data = toBase64Url(deflateSync(JSON.stringify({ theme: SMALL }), { level: 9 }));
    expect(await decodeLink(`t=1.z.${data}`)).toEqual({ theme: SMALL });
  });

  it("finds the theme in a URL, a fragment or among other parameters", async () => {
    const param = await encodeLink({ theme: SMALL });
    const url = linkUrl("https://example.com/design-bedrock/?x=1", param);
    expect(url).toBe(`https://example.com/design-bedrock/?x=1#${param}`);
    for (const input of [url, `#${param}`, `  ${param}\n`, `#v=tokens&${param}&m=dark`]) {
      expect(await decodeLink(input)).toEqual({ theme: SMALL });
    }
  });

  it("carries a theme that buildTheme accepts", async () => {
    const { theme } = await decodeLink(await encodeLink({ theme: SMALL }));
    const result = buildTheme(theme);
    expect(result.css).toContain("--bd-radius-md: 6px");
  });

  it("refuses to write what it would not read", async () => {
    const deep = { name: "Deep", x: JSON.parse(`${"[".repeat(70)}${"]".repeat(70)}`) };
    await expect(encodeLink({ theme: deep })).rejects.toMatchObject({ code: "too-deep" });
    const big = { name: "Big", tokens: { blob: "x".repeat(300_000) } };
    await expect(encodeLink({ theme: big })).rejects.toMatchObject({ code: "too-big" });
    const random = Array.from({ length: 20_000 }, (_, i) =>
      ((i * 2_654_435_761) >>> 0).toString(36),
    );
    const long = { name: "Long", tokens: { list: random } };
    await expect(encodeLink({ theme: long }, { codec: "b" })).rejects.toMatchObject({
      code: "too-long",
    });
    const loop: Record<string, unknown> = { name: "Loop" };
    loop.self = loop;
    await expect(encodeLink({ theme: loop })).rejects.toMatchObject({ code: "bad-envelope" });
    await expect(encodeLink({ theme: { name: "N", n: 1n } })).rejects.toMatchObject({
      code: "bad-envelope",
    });
    await expect(encodeLink({ theme: [] } as never)).rejects.toMatchObject({
      code: "bad-envelope",
    });
    await expect(encodeLink({ theme: SMALL }, { codec: "x" as never })).rejects.toMatchObject({
      code: "unknown-codec",
    });
  });

  it("rejects bases that are not web URLs", () => {
    expect(() => linkUrl("javascript:alert(1)", "t=1.b.e30")).toThrow(LinkError);
    expect(() => linkUrl("not a url", "t=1.b.e30")).toThrow(LinkError);
  });
});

describe("decodeLink refuses", () => {
  it("links that are too long before decoding them", async () => {
    await rejects(`t=1.z.${"A".repeat(MAX_FRAGMENT)}`, "too-long");
  });

  it("text that is not a link", async () => {
    for (const input of [
      "",
      "#",
      "t=",
      "t=1.z.",
      "t=0.z.AAAA",
      "t=1.Z.AAAA",
      "x=1.z.AAAA",
      "t=1.z.AA+A",
      "t=1.z.AA/A",
      "t=1.z.AA==",
      "t=1000.z.AAAA",
    ]) {
      await rejects(input, "malformed");
    }
  });

  it("formats newer than this reader", async () => {
    const error = await rejects("t=3.z.AAAA", "newer-format");
    expect(error.message).toContain("format 3");
  });

  it("unknown codecs", async () => {
    await rejects("t=1.x.AAAA", "unknown-codec");
  });

  it("data with an impossible base64 length", async () => {
    await rejects("t=1.z.AAAAA", "bad-base64");
  });

  it("data spelled in a non-canonical way", async () => {
    // Names of length 1 to 3 make every remainder; one of them leaves unused bits at the end.
    let param = "";
    for (const name of ["a", "ab", "abc"]) {
      param = await encodeLink({ theme: { name } }, { codec: "b" });
      if ((param.length - 6) % 4 !== 0) break;
    }
    expect((param.length - 6) % 4).not.toBe(0);
    const last = param.charAt(param.length - 1);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const twin = alphabet[alphabet.indexOf(last) ^ 1] as string;
    await rejects(`${param.slice(0, -1)}${twin}`, "bad-base64");
  });

  it("input far longer than any link, before looking for the parameter", async () => {
    await rejects(`#${"&".repeat(30_000)}t=1.b.e30`, "too-long");
  });

  it("a theme parameter in the query string", async () => {
    const param = await encodeLink({ theme: SMALL });
    await rejects(`https://example.com/?a=1&${param}`, "malformed");
  });

  it("cut, padded or mistyped zlib data", async () => {
    const param = await encodeLink({ theme: SMALL });
    await rejects(param.slice(0, -6), "corrupt");
    const data = param.slice(6);
    await rejects(
      `t=1.z.${toBase64Url(new Uint8Array([...fromBase64Url(data), 0, 1, 2]))}`,
      "corrupt",
    );
  });

  it("every one-character change that would alter the theme", async () => {
    const param = await encodeLink({ theme: SMALL });
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let changed = 0;
    for (let i = 6; i < param.length; i++) {
      for (const c of ["A", "z", "7", "_"]) {
        if (param[i] === c || !alphabet.includes(c)) continue;
        changed++;
        const mutated = `${param.slice(0, i)}${c}${param.slice(i + 1)}`;
        const result = await decodeLink(mutated).catch((error: unknown) => error);
        // Only base64 bits that fall off the last character may decode, and then to the same theme.
        if (!(result instanceof LinkError)) expect(result).toEqual({ theme: SMALL });
      }
    }
    expect(changed).toBeGreaterThan(300);
  });

  it("zip bombs, while they inflate", async () => {
    const bomb = deflateSync(`{"theme":{"name":"${" ".repeat(5_000_000)}"}}`, { level: 9 });
    const param = `t=1.z.${toBase64Url(bomb)}`;
    expect(param.length).toBeLessThan(MAX_FRAGMENT);
    const start = performance.now();
    await rejects(param, "too-big");
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("bytes that are not UTF-8", async () => {
    const bytes = new Uint8Array([...bytesOf('{"theme":{"name":"'), 0xff, 0xfe, ...bytesOf('"}}')]);
    await rejects(`t=1.b.${toBase64Url(bytes)}`, "not-utf8");
  });

  it("nesting deeper than the limit, before JSON.parse", async () => {
    const deep = `{"theme":{"name":"x","a":${"[".repeat(MAX_NESTING)}${"]".repeat(MAX_NESTING)}}}`;
    await rejects(`t=1.b.${toBase64Url(bytesOf(deep))}`, "too-deep");
  });

  it("content that is not JSON", async () => {
    await rejects(`t=1.b.${toBase64Url(bytesOf("{theme:1}"))}`, "not-json");
  });

  it("envelopes with anything but a theme object", async () => {
    for (const json of [
      "[]",
      "null",
      "1",
      '"x"',
      "{}",
      '{"theme":[]}',
      '{"theme":null}',
      '{"theme":{},"screen":{}}',
      '{"__proto__":{}}',
    ]) {
      await rejects(`t=1.b.${toBase64Url(bytesOf(json))}`, "bad-envelope");
    }
  });

  it("a document in format 1, and format 2 without one", async () => {
    const screen = JSON.stringify(SCREEN);
    for (const [format, json] of [
      [1, `{"theme":{},"document":${screen}}`],
      [2, '{"theme":{}}'],
      [2, '{"theme":{},"document":null}'],
      [2, '{"theme":{},"document":[]}'],
      [2, `{"document":${screen}}`],
      [2, `{"theme":{},"document":${screen},"title":"x"}`],
    ] as const) {
      await rejects(`t=${format}.b.${toBase64Url(bytesOf(json))}`, "bad-envelope");
    }
  });

  it("to write a document that is not an object, as it would refuse to read it", async () => {
    for (const document of [null, [], "x"]) {
      await expect(encodeLink({ theme: SMALL, document: document as never })).rejects.toMatchObject(
        { code: "bad-envelope" },
      );
    }
    const deep = JSON.parse(`${"[".repeat(70)}${"]".repeat(70)}`);
    await expect(encodeLink({ theme: SMALL, document: { deep } })).rejects.toMatchObject({
      code: "too-deep",
    });
  });

  it("shows untrusted keys escaped in messages", async () => {
    const json = `{"theme":{},"${RLO}evil\\u0007${"x".repeat(100)}":1}`;
    const error = await rejects(`t=1.b.${toBase64Url(bytesOf(json))}`, "bad-envelope");
    expect(error.message).toContain("\\u202e");
    expect(error.message).toContain("\\u0007");
    expect(error.message).toContain("…");
    expect(error.message.length).toBeLessThan(160);
  });
});

describe("nestingDepth", () => {
  it("ignores brackets inside strings and escaped quotes", () => {
    expect(nestingDepth('{"a":"[[[{{{\\"[["}')).toBe(1);
    expect(nestingDepth('[[{"a":[1]}]]')).toBe(4);
    expect(nestingDepth("1")).toBe(0);
  });
});

// Each test starts node; under a cold, busy check that can pass the 5 s default.
describe("bedrock-link", { timeout: 30_000 }, () => {
  const cli = join(import.meta.dirname, "../src/cli.ts");
  const dir = mkdtempSync(join(tmpdir(), "bedrock-link-"));
  const file = join(dir, "acme.theme.json");
  writeFileSync(file, `${BOM}${JSON.stringify(SMALL)}`);

  it("encodes a theme file and decodes the link back", () => {
    const link = execFileSync("node", [cli, "encode", file, "--base", "https://example.com/s/"], {
      encoding: "utf8",
    }).trim();
    expect(link).toMatch(/^https:\/\/example\.com\/s\/#t=1\.z\.[A-Za-z0-9_-]+$/);
    const out = join(dir, "back.theme.json");
    execFileSync("node", [cli, "decode", link, "--out", out]);
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual(SMALL);
  });

  it("reads standard input and prints only the fragment without --base", () => {
    const link = execFileSync("node", [cli, "encode", "-", "--codec", "b"], {
      input: JSON.stringify(SMALL),
      encoding: "utf8",
    }).trim();
    expect(link.startsWith("#t=1.b.")).toBe(true);
    const theme = execFileSync("node", [cli, "decode"], { input: link, encoding: "utf8" });
    expect(JSON.parse(theme)).toEqual(SMALL);
  });

  it("carries a screen document next to the theme", () => {
    const screen = join(dir, "sign-in.screen.json");
    writeFileSync(screen, JSON.stringify(SCREEN));
    const link = execFileSync("node", [cli, "encode", file, "--document", screen], {
      encoding: "utf8",
    }).trim();
    expect(link.startsWith("#t=2.z.")).toBe(true);
    const out = join(dir, "back.screen.json");
    const result = spawnSync("node", [cli, "decode", link, "--document-out", out], {
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual(SMALL);
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual(SCREEN);
    const without = spawnSync("node", [cli, "decode", link], { encoding: "utf8" });
    expect(without.stderr).toContain("--document-out");
    const none = spawnSync("node", [cli, "decode", MUSEUM.b, "--document-out", out], {
      encoding: "utf8",
    });
    expect(none.status).toBe(1);
    expect(none.stderr).toContain("no screen document");
    expect(spawnSync("node", [cli, "decode", link, "--document", screen]).status).toBe(2);
  });

  it("escapes control and bidi characters in what it prints", async () => {
    const link = await encodeLink({ theme: { name: `a${RLO}b${NEL}c` } });
    const out = execFileSync("node", [cli, "decode", link], { encoding: "utf8" });
    expect(out).toContain("a\\u202eb\\u0085c");
    expect(JSON.parse(out)).toEqual({ name: `a${RLO}b${NEL}c` });
  });

  it("fails with the error code and a usage error for bad arguments", () => {
    const bad = spawnSync("node", [cli, "decode", "t=1.z.AAAAA"], { encoding: "utf8" });
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("bad-base64:");
    const usage = spawnSync("node", [cli, "encode", file, "--base", "ftp://x"], {
      encoding: "utf8",
    });
    expect(usage.status).toBe(2);
    expect(spawnSync("node", [cli, "decode", "x", "--codec", "z"]).status).toBe(2);
    expect(spawnSync("node", [cli, "launch"]).status).toBe(2);
  });
});
