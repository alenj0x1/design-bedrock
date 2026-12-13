// The adapter's tests use its source, like every other package's, but Angular source needs the
// Angular compiler. This Vite plugin compiles src/ once per run, as `pnpm build` does (partial
// mode, the published form), and serves each file's output. The compiler runs in a child Node
// process (this file, run directly), so the test runner is not blocked for those seconds, with this
// package's own TypeScript.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const self = fileURLToPath(import.meta.url);
const root = join(dirname(self), "..");
const key = (path: string) => path.replaceAll("\\", "/").toLowerCase();
const source = key(join(root, "src/"));

export function angularSource() {
  let outputs: Promise<Map<string, string>> | undefined;
  return {
    name: "design-bedrock:angular-source",
    enforce: "pre" as const,
    async transform(_code: string, id: string) {
      const file = key(id.split("?")[0] ?? id);
      if (!file.startsWith(source) || !file.endsWith(".ts")) return null;
      outputs ??= promisify(execFile)(process.execPath, [self], {
        maxBuffer: 64 * 1024 * 1024,
      }).then(({ stdout }) => new Map<string, string>(JSON.parse(stdout)));
      const code = (await outputs).get(file);
      if (code === undefined) throw new Error(`The Angular compiler wrote nothing for ${id}`);
      return { code, map: null };
    },
  };
}

async function compile(): Promise<[string, string][]> {
  const entry = createRequire(join(root, "package.json")).resolve("@angular/compiler-cli");
  const ng: typeof import("@angular/compiler-cli") = await import(pathToFileURL(entry).href);
  const config = ng.readConfiguration(join(root, "tsconfig.build.json"));
  if (config.errors.length > 0) throw new Error(ng.formatDiagnostics(config.errors));
  const options = {
    ...config.options,
    customConditions: ["source"],
    declaration: false,
    declarationMap: false,
    sourceMap: false,
    // The core's source joins the program for its types; only this package's output is kept.
    rootDir: join(root, "../.."),
  };
  const outputs: [string, string][] = [];
  const host = ng.createCompilerHost({ options });
  host.writeFile = (fileName, data, _bom, _onError, sourceFiles) => {
    const from = key(sourceFiles?.[0]?.fileName ?? "");
    if (fileName.endsWith(".js") && from.startsWith(source)) outputs.push([from, data]);
  };
  const result = ng.performCompilation({ rootNames: config.rootNames, options, host });
  const errors = result.diagnostics.filter((diagnostic) => diagnostic.category === 1);
  if (errors.length > 0) throw new Error(ng.formatDiagnostics(errors));
  return outputs;
}

if (process.argv[1] && key(process.argv[1]) === key(self)) {
  process.stdout.write(JSON.stringify(await compile()));
}
