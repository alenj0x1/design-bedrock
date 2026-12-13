// Writes src/components.registry.json from the component specs, so building a theme never loads
// @design-bedrock/specs. Runs with --conditions=source to read the specs before they are built.
import { writeFileSync } from "node:fs";
import { SPECS } from "@design-bedrock/specs";
import { createRegistry } from "../src/components.ts";
import { stringifyJson } from "../src/json.ts";
import { registryFromSpecs } from "./component-registry.ts";

const data = registryFromSpecs(SPECS);
createRegistry(data);
writeFileSync(new URL("../src/components.registry.json", import.meta.url), stringifyJson(data));
console.log(`Wrote src/components.registry.json with ${data.components.length} components`);
