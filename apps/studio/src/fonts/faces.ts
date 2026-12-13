import { fontFileUrl, type WebFont } from "./catalog.ts";

// Font faces are built with the FontFace API from the bundled manifest, never from CSS text, so
// the pages' Content Security Policy keeps fonts to this site's own files. A face is only
// registered here; the browser downloads a file when text in its unicode range uses it.

function facesOf(font: WebFont, family: string): FontFace[] {
  return font.files.map((file) => {
    const url = new URL(fontFileUrl(font, file), document.baseURI).href;
    return new FontFace(family, `url("${url}") format("woff2")`, {
      weight: file.weight,
      style: "normal",
      display: "swap",
      unicodeRange: file.unicodeRange,
    });
  });
}

const samples = new Map<string, string>();

/**
 * A private family name for showing a font in the Studio's own pages. The real name would also
 * change the installed-font stacks that list it (Inter is in the neo-grotesque one).
 */
export function sampleFamily(font: WebFont): string {
  let family = samples.get(font.id);
  if (!family) {
    family = `bd-sample-${font.id}`;
    for (const face of facesOf(font, family)) document.fonts.add(face);
    samples.set(font.id, family);
  }
  return family;
}

const active = new Map<string, FontFace[]>();

/**
 * Registers the faces of these fonts under their real names and removes the ones no longer used,
 * so a family left in a fallback list never shows a bundled font the theme no longer picks.
 */
export function showWebFonts(fonts: readonly WebFont[]): void {
  const wanted = new Set(fonts.map((font) => font.id));
  for (const [id, faces] of active) {
    if (wanted.has(id)) continue;
    for (const face of faces) document.fonts.delete(face);
    active.delete(id);
  }
  for (const font of fonts) {
    if (active.has(font.id)) continue;
    const faces = facesOf(font, font.family);
    for (const face of faces) document.fonts.add(face);
    active.set(font.id, faces);
  }
}
