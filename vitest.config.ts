import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { angularSource } from "./packages/angular/test/compile.ts";

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [angularSource()],
  // The Studio's tests use the packages from source, as the Studio does, so they run before a build.
  resolve: {
    alias: {
      "@design-bedrock/tokens": source("./packages/tokens/src/index.ts"),
      "@design-bedrock/link": source("./packages/link/src/index.ts"),
      "@design-bedrock/specs": source("./packages/specs/src/index.ts"),
      "@design-bedrock/core": source("./packages/core/src/index.ts"),
      "@design-bedrock/vanilla": source("./packages/vanilla/src/index.ts"),
      "@design-bedrock/react": source("./packages/react/src/index.ts"),
      "@design-bedrock/lint": source("./packages/lint/src/index.ts"),
    },
  },
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
  },
});
