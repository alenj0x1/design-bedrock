#!/usr/bin/env node
import { readFile, stat, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { decodeLink, encodeLink, LinkError, linkUrl, MAX_JSON_BYTES } from "./index.ts";
import { escapeUnsafe } from "./text.ts";

const USAGE = `Usage: bedrock-link encode [<theme.json> | -] [--document <screen.json>] [--base <url>] [--codec z|b]
       bedrock-link decode [<link> | -] [--out <file>] [--document-out <file>]

Writes and reads design-bedrock links, which carry a theme, and a screen document with it, in the
URL fragment (#t=…).

  encode                   Prints a link for the theme file (- or nothing: read standard input)
    --document <file>      Also carry this screen document
    --base <url>           Studio URL to put the link on (default: print only #t=…)
    --codec z|b            z: compressed, with a checksum (default). b: uncompressed JSON
  decode                   Prints the theme a link carries (- or nothing: read standard input)
    --out <file>           Write the theme to a file instead
    --document-out <file>  Write the screen document the link carries to a file
  --help                   Show this help

decode does not validate what it reads: check the theme with bedrock-tokens --theme <file> --strict
and the document with parseDocument from @design-bedrock/specs.`;

/** Link and theme text reach the terminal: control and bidi characters are shown, not run. */
function printable(text: string): string {
  return escapeUnsafe(text, true);
}

async function readInput(source: string | undefined): Promise<string> {
  if (source === undefined || source === "-") {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) throw new Error(`the input passes ${MAX_JSON_BYTES} bytes`);
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  const info = await stat(source);
  // A device or a pipe reports size 0 and never ends.
  if (!info.isFile()) throw new Error("it is not a regular file");
  const { size } = info;
  if (size > MAX_JSON_BYTES) {
    throw new Error(`it is ${size} bytes; a theme file holds at most ${MAX_JSON_BYTES}`);
  }
  return readFile(source, "utf8");
}

/** Editors on Windows often save JSON with a byte order mark, which JSON.parse rejects. */
function parseJson(text: string): unknown {
  return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
}

async function write(path: string, text: string): Promise<boolean> {
  try {
    await writeFile(path, text);
    return true;
  } catch (error) {
    console.error(printable(`Cannot write ${path}: ${(error as Error).message}`));
    return false;
  }
}

async function main(): Promise<number> {
  let values: {
    base?: string;
    codec?: string;
    out?: string;
    document?: string;
    "document-out"?: string;
    help?: boolean;
  };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      options: {
        base: { type: "string" },
        codec: { type: "string" },
        out: { type: "string" },
        document: { type: "string" },
        "document-out": { type: "string" },
        help: { type: "boolean", short: "h" },
      },
      allowPositionals: true,
    }));
  } catch (error) {
    console.error(`${printable((error as Error).message)}\n\n${USAGE}`);
    return 2;
  }
  const [command, source, ...extra] = positionals;
  if (values.help || command === undefined) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  if (extra.length > 0 || (command !== "encode" && command !== "decode")) {
    console.error(printable(`Unexpected argument: ${positionals.join(" ")}\n\n${USAGE}`));
    return 2;
  }
  if (command === "encode" && (values.out !== undefined || values["document-out"] !== undefined)) {
    console.error(`--out and --document-out go with decode\n\n${USAGE}`);
    return 2;
  }
  if (
    command === "decode" &&
    (values.base !== undefined || values.codec !== undefined || values.document !== undefined)
  ) {
    console.error(`--base, --codec and --document go with encode\n\n${USAGE}`);
    return 2;
  }

  let input: string;
  try {
    // decode takes the link itself; encode takes a file path.
    input =
      command === "decode" && source !== undefined && source !== "-"
        ? source
        : await readInput(source);
  } catch (error) {
    console.error(printable(`Cannot read ${source ?? "the input"}: ${(error as Error).message}`));
    return 1;
  }

  try {
    if (command === "encode") {
      if (values.codec !== undefined && values.codec !== "z" && values.codec !== "b") {
        console.error(`--codec is z or b\n\n${USAGE}`);
        return 2;
      }
      if (values.base !== undefined) {
        try {
          linkUrl(values.base, "");
        } catch (error) {
          console.error(
            printable(`--base is not an http or https URL: ${(error as Error).message}`),
          );
          return 2;
        }
      }
      let theme: unknown;
      try {
        theme = parseJson(input);
      } catch (error) {
        console.error(printable(`The theme is not JSON: ${(error as Error).message}`));
        return 1;
      }
      let document: unknown;
      if (values.document !== undefined) {
        let text: string;
        try {
          text = await readInput(values.document);
        } catch (error) {
          console.error(printable(`Cannot read ${values.document}: ${(error as Error).message}`));
          return 1;
        }
        try {
          document = parseJson(text);
        } catch (error) {
          console.error(printable(`The document is not JSON: ${(error as Error).message}`));
          return 1;
        }
      }
      const envelope = { theme: theme as Record<string, unknown> };
      const param = await encodeLink(
        document === undefined
          ? envelope
          : { ...envelope, document: document as Record<string, unknown> },
        values.codec === undefined ? {} : { codec: values.codec },
      );
      console.log(values.base === undefined ? `#${param}` : linkUrl(values.base, param));
      return 0;
    }
    const { theme, document } = await decodeLink(input);
    const text = `${printable(JSON.stringify(theme, null, 2))}\n`;
    if (values.out === undefined) process.stdout.write(text);
    else if (!(await write(values.out, text))) return 1;
    const documentOut = values["document-out"];
    if (document === undefined) {
      if (documentOut !== undefined) {
        console.error("The link carries no screen document");
        return 1;
      }
    } else if (documentOut === undefined) {
      console.error(
        "The link also carries a screen document: add --document-out <file> to keep it",
      );
    } else if (!(await write(documentOut, `${printable(JSON.stringify(document, null, 2))}\n`))) {
      return 1;
    }
    return 0;
  } catch (error) {
    if (error instanceof LinkError) {
      console.error(printable(`${error.code}: ${error.message}`));
      return 1;
    }
    throw error;
  }
}

process.exitCode = await main();
