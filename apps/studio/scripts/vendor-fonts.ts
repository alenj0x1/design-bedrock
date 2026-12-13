// Copies the Studio's bundled fonts out of Fontsource packages and writes their manifest.
//
// The Studio never loads a font from another site, so the files live in public/fonts. To update
// them, fetch the packages with `npm pack --ignore-scripts @fontsource-variable/<id>` (or
// `@fontsource/<id>` for the families listed as static below), extract each tarball into its own
// folder inside one empty directory, and run:
//
//   node apps/studio/scripts/vendor-fonts.ts <that directory>
//
// Only the latin and latin-ext subsets of the upright style are copied: the variable `wght` file
// where there is one, and weights 400 to 700 otherwise. Every family must be licensed under the
// SIL Open Font License or Apache-2.0, and its license text is copied next to its files.

import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Category = "sans" | "serif" | "mono" | "rounded";

const FAMILIES: readonly { id: string; category: Category; variable: boolean }[] = [
  { id: "inter", category: "sans", variable: true },
  { id: "poppins", category: "sans", variable: false },
  { id: "montserrat", category: "sans", variable: true },
  { id: "dm-sans", category: "sans", variable: true },
  { id: "manrope", category: "sans", variable: true },
  { id: "plus-jakarta-sans", category: "sans", variable: true },
  { id: "outfit", category: "sans", variable: true },
  { id: "figtree", category: "sans", variable: true },
  { id: "open-sans", category: "sans", variable: true },
  { id: "roboto", category: "sans", variable: true },
  { id: "lato", category: "sans", variable: false },
  { id: "work-sans", category: "sans", variable: true },
  { id: "space-grotesk", category: "sans", variable: true },
  { id: "ibm-plex-sans", category: "sans", variable: true },
  { id: "rubik", category: "sans", variable: true },
  { id: "sora", category: "sans", variable: true },
  { id: "urbanist", category: "sans", variable: true },
  { id: "lexend", category: "sans", variable: true },
  { id: "playfair-display", category: "serif", variable: true },
  { id: "lora", category: "serif", variable: true },
  { id: "merriweather", category: "serif", variable: true },
  { id: "source-serif-4", category: "serif", variable: true },
  { id: "fraunces", category: "serif", variable: true },
  { id: "fredoka", category: "rounded", variable: true },
  { id: "nunito", category: "rounded", variable: true },
  { id: "quicksand", category: "rounded", variable: true },
  { id: "comfortaa", category: "rounded", variable: true },
  { id: "varela-round", category: "rounded", variable: false },
  { id: "jetbrains-mono", category: "mono", variable: true },
  { id: "geist-mono", category: "mono", variable: true },
  { id: "fira-code", category: "mono", variable: true },
  { id: "ibm-plex-mono", category: "mono", variable: false },
  { id: "dm-mono", category: "mono", variable: false },
  { id: "space-mono", category: "mono", variable: false },
];

const SUBSETS = ["latin", "latin-ext"] as const;
const STATIC_WEIGHTS = [400, 500, 600, 700];
const LICENSES = new Set(["OFL-1.1", "Apache-2.0"]);

const [source] = process.argv.slice(2);
if (!source) throw new Error("usage: node vendor-fonts.ts <directory of extracted packages>");

const studio = new URL("..", import.meta.url);
const output = new URL("public/fonts/", studio);
const manifestPath = new URL("src/fonts/manifest.json", studio);

/** Each extracted package, by its package name, wherever its folder is in `source`. */
const packages = new Map<string, string>();
for (const entry of readdirSync(source)) {
  const folder = join(source, entry, "package");
  try {
    const json = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
    packages.set(json.name, folder);
  } catch {
    // Not a package folder.
  }
}

/** The unicode-range of one face in a package's CSS, found by the comment Fontsource writes. */
function unicodeRange(css: string, face: string): string {
  const start = css.indexOf(`/* ${face} */`);
  const match = start === -1 ? null : /unicode-range:\s*([^;]+);/.exec(css.slice(start));
  if (!match?.[1]) throw new Error(`no unicode-range for ${face}`);
  return match[1].trim();
}

rmSync(output, { recursive: true, force: true });
const families = FAMILIES.map(({ id, category, variable }) => {
  const name = `${variable ? "@fontsource-variable" : "@fontsource"}/${id}`;
  const folder = packages.get(name);
  if (!folder) throw new Error(`missing package ${name}`);
  const read = (file: string) => readFileSync(join(folder, file), "utf8");
  const pkg = JSON.parse(read("package.json"));
  const meta = JSON.parse(read("metadata.json"));
  if (!LICENSES.has(pkg.license) || meta.license?.type !== pkg.license) {
    throw new Error(`${name} is licensed under ${pkg.license}, not OFL-1.1 or Apache-2.0`);
  }
  const license = read("LICENSE");
  if (!/SIL OPEN FONT LICENSE Version 1\.1|Apache License/i.test(license)) {
    throw new Error(`${name} has no license text`);
  }

  const target = new URL(`${id}/`, output);
  mkdirSync(target, { recursive: true });
  writeFileSync(new URL(pkg.license === "OFL-1.1" ? "OFL.txt" : "LICENSE.txt", target), license);

  const css = read(variable ? "wght.css" : "index.css") + (variable ? "" : allWeightsCss(folder));
  const wght = meta.variable?.wght;
  const weights: number[] = variable
    ? [Number(wght.min), Number(wght.max)]
    : STATIC_WEIGHTS.filter((w) => meta.weights.includes(w));
  const files = SUBSETS.flatMap((subset) =>
    (variable ? ["wght"] : weights.map(String)).map((weight) => {
      const face = `${id}-${subset}-${weight}-normal`;
      copyFileSync(join(folder, "files", `${face}.woff2`), new URL(`${face}.woff2`, target));
      return {
        file: `${face}.woff2`,
        weight: variable ? `${weights[0]} ${weights[1]}` : weight,
        unicodeRange: unicodeRange(css, face),
      };
    }),
  );
  return {
    id,
    family: meta.family as string,
    category,
    variable,
    weights,
    license: pkg.license as string,
    package: name,
    version: pkg.version as string,
    files,
  };
});

/** A static package keeps each weight's faces in its own CSS file. */
function allWeightsCss(folder: string): string {
  return STATIC_WEIGHTS.map((w) => {
    try {
      return readFileSync(join(folder, `${w}.css`), "utf8");
    } catch {
      return "";
    }
  }).join("\n");
}

writeFileSync(manifestPath, `${JSON.stringify({ families }, null, 2)}\n`);
console.log(`${families.length} families written to ${output.pathname}`);
