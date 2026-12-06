import { writeFileSync } from "node:fs";
import { stringifyJson } from "../src/json.ts";
import { themeSchema } from "../src/schema.ts";

const file = new URL("../schema/theme.v1.schema.json", import.meta.url);
const start = performance.now();
const text = stringifyJson(themeSchema());
const elapsed = performance.now() - start;
writeFileSync(file, text);
console.log(
  `Wrote schema/theme.v1.schema.json: ${(text.length / 1024).toFixed(0)} KB in ${elapsed.toFixed(0)} ms`,
);
