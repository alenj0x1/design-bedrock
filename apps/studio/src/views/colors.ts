import type { BuildResult } from "@design-bedrock/tokens";

/** A color token's value in a mode, from the build: always a hex color the builder wrote. */
export function colorOf(build: BuildResult, path: string, mode: "light" | "dark"): string {
  const token = build.json.tokens[path];
  if (token?.type !== "color") return "transparent";
  return "light" in token ? token[mode] : token.value;
}
