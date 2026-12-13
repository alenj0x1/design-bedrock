#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import { parseArgs } from "node:util";
import { escapeUnsafe, type Finding, lintCss, lintDocument, lintHtml, lintJsx } from "./index.ts";

const MAX_FILE_BYTES = 1024 * 1024;

const USAGE = `Usage: bedrock-lint <files...> [--format text|json]

Checks files against the design-bedrock specs and tokens.

  .html, .htm    classes, data-bd-* attributes, style, and component rules
  .css           classes and data-bd-* in selectors, --bd-* variables, !important
  .jsx, .tsx     className, data-bd-*, @design-bedrock/react props, variables
  .json          screen documents ("version": 1 and "root"); other JSON is skipped

  --format text|json   Output (default: text)
  --help               Show this help

Exit code: 0 without errors (warnings allowed), 1 with errors, 2 for a usage error.`;

type Kind = "html" | "css" | "jsx" | "json";

const KINDS: Record<string, Kind> = {
  ".html": "html",
  ".htm": "html",
  ".css": "css",
  ".jsx": "jsx",
  ".tsx": "jsx",
  ".json": "json",
};

interface Result {
  file: string;
  findings?: Finding[];
  skipped?: string;
}

async function read(file: string): Promise<string> {
  const info = await stat(file);
  // A device or a pipe reports size 0 and never ends.
  if (!info.isFile()) throw new Error("it is not a regular file");
  if (info.size > MAX_FILE_BYTES) {
    throw new Error(`it is ${info.size} bytes; bedrock-lint reads at most ${MAX_FILE_BYTES}`);
  }
  const text = await readFile(file, "utf8");
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function isDocument(text: string): boolean {
  try {
    const value: unknown = JSON.parse(text);
    return (
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value) &&
      (value as Record<string, unknown>).version === 1 &&
      "root" in value
    );
  } catch {
    // Not JSON at all: lintDocument reports it, if the file looks like a document.
    return /"root"\s*:/.test(text);
  }
}

async function lintFile(file: string, kind: Kind): Promise<Result> {
  const text = await read(file);
  switch (kind) {
    case "html":
      return { file, findings: lintHtml(text) };
    case "css":
      return { file, findings: lintCss(text) };
    case "jsx":
      return { file, findings: lintJsx(text) };
    case "json":
      return isDocument(text)
        ? { file, findings: lintDocument(text) }
        : { file, skipped: "not a screen document" };
  }
}

function formatText(results: readonly Result[], errors: number, warnings: number): string {
  const lines: string[] = [];
  for (const result of results) {
    for (const f of result.findings ?? []) {
      const where = f.line > 0 ? `${result.file}:${f.line}:${f.column}` : result.file;
      lines.push(`${where}  ${f.level}  ${f.message}  (${f.rule})`);
    }
  }
  const files = results.filter((result) => result.findings).length;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  lines.push(
    `${plural(errors, "error")}, ${plural(warnings, "warning")} in ${plural(files, "file")}`,
  );
  return lines.join("\n");
}

async function main(): Promise<number> {
  let values: { format?: string; help?: boolean };
  let files: string[];
  try {
    ({ values, positionals: files } = parseArgs({
      options: { format: { type: "string" }, help: { type: "boolean", short: "h" } },
      allowPositionals: true,
    }));
  } catch (error) {
    console.error(`${escapeUnsafe((error as Error).message)}\n\n${USAGE}`);
    return 2;
  }
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const format = values.format ?? "text";
  if (format !== "text" && format !== "json") {
    console.error(`--format is text or json\n\n${USAGE}`);
    return 2;
  }
  if (files.length === 0) {
    console.error(USAGE);
    return 2;
  }
  const unknown = files.filter((file) => !KINDS[extname(file).toLowerCase()]);
  if (unknown.length > 0) {
    console.error(
      escapeUnsafe(`Cannot lint ${unknown.join(", ")}: use .html, .css, .jsx, .tsx or .json`),
    );
    return 2;
  }

  const results: Result[] = [];
  let failed = false;
  for (const file of files) {
    try {
      results.push(await lintFile(file, KINDS[extname(file).toLowerCase()] as Kind));
    } catch (error) {
      console.error(escapeUnsafe(`Cannot read ${file}: ${(error as Error).message}`));
      failed = true;
    }
  }
  const all = results.flatMap((result) => result.findings ?? []);
  const errors = all.filter((f) => f.level === "error").length;
  const warnings = all.length - errors;
  if (format === "json") {
    console.log(escapeUnsafe(JSON.stringify({ errors, warnings, files: results }, null, 2)));
  } else {
    console.log(escapeUnsafe(formatText(results, errors, warnings)));
  }
  return errors > 0 || failed ? 1 : 0;
}

process.exitCode = await main();
