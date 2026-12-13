import { flattenTree, toTokenMap } from "./dtcg.ts";
import defaultTheme from "./themes/default.theme.json" with { type: "json" };
import type { TokenSet } from "./token-set.ts";
import colorDark from "./tokens/color.dark.tokens.json" with { type: "json" };
import colorLight from "./tokens/color.light.tokens.json" with { type: "json" };
import motion from "./tokens/motion.tokens.json" with { type: "json" };
import palette from "./tokens/palette.tokens.json" with { type: "json" };
import semantic from "./tokens/semantic.tokens.json" with { type: "json" };
import size from "./tokens/size.tokens.json" with { type: "json" };
import typography from "./tokens/typography.tokens.json" with { type: "json" };

/** The built-in theme, as written in its JSON file. */
export const DEFAULT_THEME: unknown = defaultTheme;

/** The design system's own tokens, before any theme is applied. */
export function baseTokenSet(): TokenSet {
  const shared = toTokenMap(
    [palette, size, typography, motion, semantic].flatMap((tree) => flattenTree(tree)),
  );
  return {
    shared,
    modes: {
      light: toTokenMap(flattenTree(colorLight), shared),
      dark: toTokenMap(flattenTree(colorDark), shared),
    },
  };
}
