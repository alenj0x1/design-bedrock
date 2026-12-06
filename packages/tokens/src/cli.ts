#!/usr/bin/env node
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildTheme } from "./build.ts";
import { formatCatalog, tokenCatalog } from "./catalog.ts";
import { TokenError } from "./dtcg.ts";
import { stringifyJson } from "./json.ts";

/** A full theme that changes every token is under 100 KiB. */
const MAX_THEME_BYTES = 256 * 1024;

const USAGE = `Usage: bedrock-tokens [--theme <file>] [--out <dir>] [--selector <css>] [--strict]
       bedrock-tokens --list [<path>] [--theme <file>]

Builds tokens.css and tokens.json from a design-bedrock theme.

  --theme <file>     Theme file (default: the built-in theme)
  --out <dir>        Output folder (default: the current folder)
  --selector <css>   Element that holds the variables (default: :root), such as .brand-b
  --strict           Write nothing and fail when a color pair does not reach its contrast
  --list [<path>]    Print every token, or those under a path such as color.text, and write nothing
  --help             Show this help`;

/** Theme text reaches the terminal through messages: control characters are shown, not run. */
function printable(text: string): string {
  let out = "";
  for (const c of text) {
    const code = c.codePointAt(0) ?? 0;
    const unsafe =
      (code < 0x20 && c !== "\n" && c !== "\t") ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    out += unsafe ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  }
  return out;
}

async function main(): Promise<number> {
  let values: {
    theme?: string;
    out?: string;
    selector?: string;
    strict?: boolean;
    list?: boolean;
    help?: boolean;
  };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      options: {
        theme: { type: "string" },
        out: { type: "string" },
        selector: { type: "string" },
        strict: { type: "boolean" },
        list: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
      allowPositionals: true,
    }));
  } catch (error) {
    console.error(`${printable((error as Error).message)}\n\n${USAGE}`);
    return 2;
  }
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  if (positionals.length > (values.list ? 1 : 0)) {
    const extra = values.list ? positionals.slice(1) : positionals;
    console.error(printable(`Unexpected argument: ${extra.join(" ")}\n\n${USAGE}`));
    return 2;
  }
  if (values.theme === "" || values.out === "") {
    console.error(`--theme and --out need a path\n\n${USAGE}`);
    return 2;
  }

  let theme: unknown;
  if (values.theme !== undefined) {
    try {
      const { size } = await stat(values.theme);
      if (size > MAX_THEME_BYTES) {
        throw new Error(`it is ${size} bytes; a theme file holds at most ${MAX_THEME_BYTES}`);
      }
      const text = await readFile(values.theme, "utf8");
      // Editors on Windows often save JSON with a byte order mark, which JSON.parse rejects.
      theme = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
    } catch (error) {
      console.error(
        printable(`Cannot read the theme ${values.theme}: ${(error as Error).message}`),
      );
      return 1;
    }
  }

  const start = performance.now();
  const result = buildTheme(
    theme,
    values.selector === undefined ? {} : { selector: values.selector },
  );
  const elapsed = performance.now() - start;

  if (values.list) {
    const prefix = positionals[0];
    const text = formatCatalog(tokenCatalog(result.json), {
      ...(prefix === undefined ? {} : { prefix }),
      width: process.stdout.columns ?? 100,
    });
    if (!text) {
      console.error(printable(`No token is at ${prefix} or under it`));
      return 1;
    }
    console.log(text);
    return 0;
  }

  for (const w of result.warnings) console.warn(printable(`Warning: ${w.path}: ${w.message}`));
  const failures = result.contrast.filter((r) => !r.pass);
  for (const f of failures) {
    console.warn(
      `Low contrast in ${f.mode} mode: ${f.foreground} on ${f.background} is ${f.ratio.toFixed(2)}:1, needs ${f.minimum}:1`,
    );
  }
  const passed = result.contrast.length - failures.length;
  const checks = `${passed}/${result.contrast.length} contrast checks pass`;
  if (values.strict && failures.length > 0) {
    console.error(printable(`Not written: "${result.theme.name}" ${checks}`));
    return 1;
  }

  const out = resolve(values.out ?? ".");
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "tokens.css"), result.css);
  await writeFile(join(out, "tokens.json"), stringifyJson(result.json));

  const count = Object.keys(result.json.tokens).length;
  console.log(
    printable(
      `Built "${result.theme.name}" in ${elapsed.toFixed(1)} ms: ${count} tokens, ${checks} → ${out}`,
    ),
  );
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      printable(
        error instanceof TokenError ? `Invalid theme. ${message}` : `Build failed: ${message}`,
      ),
    );
    process.exitCode = 1;
  },
);
