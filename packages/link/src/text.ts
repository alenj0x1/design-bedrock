/**
 * Writes C1 controls and bidi overrides as `\uXXXX`, and C0 controls too when `c0` is set (tab and
 * line feed stay). Checked by code point, not with a regular expression: editing tools have
 * saved escapes in character classes as the invisible characters themselves.
 */
export function escapeUnsafe(text: string, c0: boolean): string {
  let out = "";
  for (const c of text) {
    const code = c.codePointAt(0) ?? 0;
    const unsafe =
      (c0 && code < 0x20 && code !== 0x09 && code !== 0x0a) ||
      (code >= 0x7f && code <= 0x9f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069);
    out += unsafe ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  }
  return out;
}
