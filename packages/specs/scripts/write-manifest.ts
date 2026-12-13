// Writes dist/manifest.json: every component spec as JSON, for the Studio, agents and lint.
import { mkdirSync, writeFileSync } from "node:fs";
import { SPECS } from "../src/index.ts";

const out = new URL("../dist/", import.meta.url);
mkdirSync(out, { recursive: true });
const manifest = { manifestVersion: 1, components: SPECS };
writeFileSync(new URL("manifest.json", out), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote manifest.json with ${SPECS.length} components`);
