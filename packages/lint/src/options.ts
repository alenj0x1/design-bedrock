import type { ComponentSpec } from "@design-bedrock/specs";

export interface LintOptions {
  /** The component specs to check against (default: every spec of @design-bedrock/specs). */
  specs?: readonly ComponentSpec[];
}
