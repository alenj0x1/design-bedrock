import { fromBase64Url, nestingDepth, toBase64Url } from "./encoding.ts";
import { LinkError } from "./error.ts";
import { escapeUnsafe } from "./text.ts";

export { LinkError, type LinkErrorCode } from "./error.ts";

/** The envelope format this version writes and the newest one it reads. */
export const CURRENT_FORMAT = 1;
/** Longest `t=` parameter read, prefix included: seven times the heaviest real theme. */
export const MAX_FRAGMENT = 16_384;
/** Most bytes a link may expand to; counted while it inflates, so a zip bomb stops early. */
export const MAX_JSON_BYTES = 262_144;
/** Deepest `[` and `{` nesting read, checked before `JSON.parse` walks the text. */
export const MAX_NESTING = 64;

/** `z`: zlib deflate (RFC 1950), whose Adler-32 rejects a cut or mistyped link. `b`: plain JSON. */
export type LinkCodec = "z" | "b";

/**
 * What a link carries. `theme` is untrusted and not validated here: pass it to `parseTheme` or
 * `buildTheme` from `@design-bedrock/tokens` before using it.
 */
export interface LinkEnvelope {
  theme: Record<string, unknown>;
}

/** Room for the address before `#` and other fragment parameters, when a whole URL is read. */
const MAX_URL_EXTRA = 4_096;
const PARAM = /^t=([1-9][0-9]{0,2})\.([a-z])\.([A-Za-z0-9_-]+)$/;

/**
 * Writes the `t=` parameter for a link, such as `t=1.z.eJyr…`. Put it after `#` in a Studio URL
 * (see `linkUrl`). Throws `LinkError` when the result would be refused by `decodeLink`.
 */
export async function encodeLink(
  envelope: LinkEnvelope,
  options: { codec?: LinkCodec } = {},
): Promise<string> {
  readEnvelope(envelope);
  const codec = options.codec ?? "z";
  if (codec !== "z" && codec !== "b") {
    throw new LinkError("unknown-codec", `Unknown codec; use "z" or "b"`);
  }
  let text: string;
  try {
    text = JSON.stringify({ theme: envelope.theme });
  } catch {
    throw new LinkError("bad-envelope", "The theme cannot be written as JSON (a loop or a BigInt)");
  }
  const json = new TextEncoder().encode(text);
  if (json.length > MAX_JSON_BYTES) {
    throw new LinkError(
      "too-big",
      `The theme is ${json.length} bytes of JSON; a link holds at most ${MAX_JSON_BYTES}`,
    );
  }
  if (nestingDepth(text) > MAX_NESTING) {
    throw new LinkError("too-deep", `The theme nests deeper than ${MAX_NESTING} levels`);
  }
  const data = toBase64Url(codec === "z" ? await deflate(json) : json);
  const param = `t=${CURRENT_FORMAT}.${codec}.${data}`;
  if (param.length > MAX_FRAGMENT) {
    throw new LinkError(
      "too-long",
      `The link would be ${param.length} characters; it holds at most ${MAX_FRAGMENT}. Share the theme file instead`,
    );
  }
  return param;
}

/** A URL like `base` whose fragment is the link. `base` must be an http or https URL. */
export function linkUrl(base: string, param: string): string {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new LinkError("malformed", "The base is not a URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new LinkError("malformed", "The base must be an http or https URL");
  }
  url.hash = param;
  return url.href;
}

/**
 * Reads a link: a whole URL, its fragment (`#t=…`) or the bare parameter (`t=…`). Other fragment
 * parameters, separated by `&`, are ignored. Every step has a limit and throws `LinkError`.
 */
export async function decodeLink(input: string): Promise<LinkEnvelope> {
  // A URL before the fragment and other parameters may add some text, but not without bound.
  if (input.length > MAX_FRAGMENT + MAX_URL_EXTRA) {
    throw new LinkError(
      "too-long",
      `The link is ${input.length} characters; a link holds at most ${MAX_FRAGMENT}`,
    );
  }
  const param = themeParam(input);
  if (param.length > MAX_FRAGMENT) {
    throw new LinkError(
      "too-long",
      `The link is ${param.length} characters; a link holds at most ${MAX_FRAGMENT}`,
    );
  }
  const match = PARAM.exec(param);
  if (!match) {
    throw new LinkError(
      "malformed",
      "This is not a design-bedrock link: it needs t=<format>.<codec>.<data>",
    );
  }
  const [, formatText, codec, data] = match as unknown as [string, string, string, string];
  const format = Number(formatText);
  if (format > CURRENT_FORMAT) {
    throw new LinkError(
      "newer-format",
      `The link uses format ${format} and this reader reads up to ${CURRENT_FORMAT}: update it or reload the page`,
    );
  }
  if (codec !== "z" && codec !== "b") {
    throw new LinkError("unknown-codec", `Unknown codec ${quoted(codec)}; links use "z" or "b"`);
  }
  const bytes = fromBase64Url(data);
  const raw = codec === "z" ? await inflate(bytes) : bytes;
  if (raw.length > MAX_JSON_BYTES) {
    throw new LinkError("too-big", `The link holds more than ${MAX_JSON_BYTES} bytes`);
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
  } catch {
    throw new LinkError("not-utf8", "The link is damaged: its text is not valid UTF-8");
  }
  if (nestingDepth(text) > MAX_NESTING) {
    throw new LinkError("too-deep", `The link nests deeper than ${MAX_NESTING} levels`);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new LinkError("not-json", "The link is damaged: its content is not JSON");
  }
  return readEnvelope(value);
}

/** Without `#` the input is the bare parameter; a query string is never read. */
function themeParam(input: string): string {
  const text = input.trim();
  const hash = text.indexOf("#");
  if (hash === -1) return text;
  const fragment = text.slice(hash + 1);
  for (const part of fragment.split("&")) {
    if (part.startsWith("t=")) return part;
  }
  return fragment;
}

/** Only the keys a format defines are accepted, as `parseTheme` does with a theme. */
function readEnvelope(value: unknown): LinkEnvelope {
  if (!isPlainObject(value)) {
    throw new LinkError("bad-envelope", 'A link holds a JSON object like {"theme": {…}}');
  }
  for (const key of Object.keys(value)) {
    if (key !== "theme") {
      throw new LinkError(
        "bad-envelope",
        `Unknown key ${quoted(key)}; format 1 holds only "theme"`,
      );
    }
  }
  const { theme } = value;
  if (!isPlainObject(theme)) {
    throw new LinkError("bad-envelope", '"theme" must be a theme object');
  }
  return { theme };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Inflates and counts each chunk, cancelling as soon as the output passes the limit. */
async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const reader = new Blob([bytes as Uint8Array<ArrayBuffer>])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => {});
        throw new LinkError("too-big", `The link expands past ${MAX_JSON_BYTES} bytes`);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof LinkError) throw error;
    throw new LinkError(
      "corrupt",
      "The link is damaged or incomplete: its checksum does not match",
    );
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** Untrusted text in a message: JSON-escaped, cut short, with control and bidi characters shown. */
function quoted(text: string): string {
  const shown = text.length > 60 ? `${text.slice(0, 60)}…` : text;
  return escapeUnsafe(JSON.stringify(shown), false);
}
