import type { ComponentSpec } from "@design-bedrock/specs";
import type { BehaviorOption, RegistryData } from "../src/components.ts";

/** The part of the specs a theme build needs: names, types, fallbacks, themeable options, pairs. */
export function registryFromSpecs(specs: readonly ComponentSpec[]): RegistryData {
  return {
    components: specs.map((spec) => ({
      name: spec.name,
      tokens: spec.tokens.map(({ name, type, fallback, description }) => ({
        name,
        type,
        fallback,
        description,
      })),
      options: Object.keys(spec.options),
      behavior: Object.fromEntries(
        Object.entries(spec.options)
          .filter(([, option]) => option.themeable)
          .map(([name, option]) => {
            const { type, values, min, max, maxLength } = option;
            const read = {
              type,
              default: option.default,
              ...(values ? { values: [...values] } : {}),
              ...(min === undefined ? {} : { min }),
              ...(max === undefined ? {} : { max }),
              ...(maxLength === undefined ? {} : { maxLength }),
            };
            return [name, read as BehaviorOption];
          }),
      ),
      contrast: (spec.contrast ?? []).map(({ foreground, backgrounds, minimum }) => ({
        foreground,
        backgrounds: [...backgrounds],
        minimum,
      })),
    })),
  };
}
