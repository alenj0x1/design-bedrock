// JSON import attributes are only Newly available in browsers, so the published modules carry
// their JSON as data instead of importing it.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const IMPORT = /^import (\w+) from "(\.{1,2}\/[^"]+\.json)" with \{ type: "json" \};$/gm;

const dist = resolve(process.argv[2] ?? "dist");
let inlined = 0;
for (const entry of await readdir(dist, { recursive: true })) {
  if (!entry.endsWith(".js")) continue;
  const file = join(dist, entry);
  const code = await readFile(file, "utf8");
  const imports = [...code.matchAll(IMPORT)];
  if (imports.length === 0) continue;
  const data = new Map<string, string>();
  for (const [, , specifier] of imports) {
    const text = await readFile(resolve(dirname(file), specifier as string), "utf8");
    data.set(specifier as string, JSON.stringify(JSON.stringify(JSON.parse(text))));
  }
  const output = code.replace(IMPORT, (_, name: string, specifier: string) => {
    inlined++;
    return `const ${name} = JSON.parse(${data.get(specifier)});`;
  });
  if (/with \{ type: "json" \}/.test(output)) {
    console.error(`${file} imports JSON in a form this script does not inline`);
    process.exit(1);
  }
  await writeFile(file, output);
}
if (inlined === 0) {
  console.error(`No JSON import found under ${dist}`);
  process.exit(1);
}
console.log(`Inlined ${inlined} JSON imports`);
