// Writes schema/document.v1.schema.json from the specs: run it after changing any spec.
import { writeFileSync } from "node:fs";
import { documentSchema, SPECS } from "../src/index.ts";

const file = new URL("../schema/document.v1.schema.json", import.meta.url);
writeFileSync(file, `${JSON.stringify(documentSchema(SPECS), null, 2)}\n`);
console.log(`Wrote schema/document.v1.schema.json for ${SPECS.length} components`);
