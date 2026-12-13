import type { avatar, OptionsOf } from "@design-bedrock/specs";
import { graphemes, safeLocale } from "./locale.ts";
import { type Attrs, type Child, h, passthrough, type VNode } from "./vnode.ts";

export type AvatarOptions = OptionsOf<typeof avatar> & {
  /** The image failed to load: it is hidden and the initials show. Set by the adapters. */
  imageFailed?: boolean;
};

/** Attributes an avatar passes through unchanged; a test keeps it equal to the spec's list. */
export const AVATAR_PASSTHROUGH = ["id", "title"] as const;

export type AvatarAttrs = Partial<Record<(typeof AVATAR_PASSTHROUGH)[number], string>>;

const IMAGE_URL = /^(https?:\/\/|\/|\.\/|\.\.\/)/i;
const INITIAL = /[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]/u;

/** The photo URL when it is http, https or relative; anything else (data:, javascript:) is dropped. */
export function avatarSrc(src: string | null | undefined): string | undefined {
  return src && IMAGE_URL.test(src) ? src : undefined;
}

/**
 * Up to two initials: the first letter, digit or emoji of the first and the last word, whole
 * graphemes (accents and emoji sequences stay together), uppercased in the locale.
 */
export function initials(name: string, locale?: string | null): string {
  const tag = safeLocale(locale);
  const words = name
    .split(/\s+/u)
    .map((word) => firstInitial(word, tag))
    .filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.join("").toLocaleUpperCase(tag);
}

function firstInitial(word: string, locale: string | undefined): string {
  const segmenter = graphemes(locale);
  const parts = segmenter
    ? Array.from(segmenter.segment(word), (part) => part.segment)
    : Array.from(word);
  return parts.find((part) => INITIAL.test(part)) ?? "";
}

export function renderAvatar(options: AvatarOptions, extra?: AvatarAttrs): VNode {
  const name = options.name ?? "";
  const attrs: Attrs = { class: "bd-avatar" };
  if (options.size) attrs["data-bd-size"] = options.size;
  if (options.shape && options.shape !== "circle") attrs["data-bd-shape"] = options.shape;
  if (options.decorative) attrs["aria-hidden"] = "true";

  const children: Child[] = [];
  const src = avatarSrc(options.src);
  if (src) {
    const image: Attrs = {
      class: "bd-avatar__image",
      src,
      alt: options.decorative ? "" : name,
      loading: "lazy",
    };
    if (options.imageFailed) image.hidden = "";
    children.push(h("img", image, [], "image"));
  }
  const text: Attrs = { class: "bd-avatar__initials" };
  if (!options.decorative) {
    text.role = "img";
    text["aria-label"] = name;
  }
  children.push(h("span", text, [initials(name, options.locale)]));
  return h("span", { ...attrs, ...passthrough(AVATAR_PASSTHROUGH, extra) }, children, "root");
}
