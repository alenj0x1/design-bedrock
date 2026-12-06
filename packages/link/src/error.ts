export type LinkErrorCode =
  | "too-long"
  | "malformed"
  | "newer-format"
  | "unknown-codec"
  | "bad-base64"
  | "corrupt"
  | "too-big"
  | "not-utf8"
  | "too-deep"
  | "not-json"
  | "bad-envelope";

/** A link that cannot be read or written. `code` is stable; the message is plain English text. */
export class LinkError extends Error {
  readonly code: LinkErrorCode;
  constructor(code: LinkErrorCode, message: string) {
    super(message);
    this.name = "LinkError";
    this.code = code;
  }
}
