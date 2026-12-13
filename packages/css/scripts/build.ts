// Copies every stylesheet to dist/ and writes dist/all.css: the layer order, base, every
// component in name order, then utilities, as one file without @import chains.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const src = new URL("../src/", import.meta.url);
const out = new URL("../dist/", import.meta.url);
const ORDER = "@layer bedrock.tokens, bedrock.base, bedrock.components, bedrock.utilities;";
const FIXED = ["layers.css", "base.css", "utilities.css"];

mkdirSync(out, { recursive: true });
const files = readdirSync(src).filter((name) => name.endsWith(".css"));
for (const name of files) writeFileSync(new URL(name, out), readFileSync(new URL(name, src)));

const components = files.filter((name) => !FIXED.includes(name)).sort();
const parts = ["base.css", ...components, "utilities.css"].map((name) =>
  readFileSync(new URL(name, src), "utf8").replace(ORDER, "").trim(),
);
writeFileSync(new URL("all.css", out), `${ORDER}\n\n${parts.join("\n\n")}\n`);
console.log(`Wrote ${files.length} stylesheets and all.css with ${components.length} components`);
