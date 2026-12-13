import { type AvatarAttrs, type AvatarOptions, renderAvatar } from "@design-bedrock/core";
import { type ReactNode, type Ref, useState } from "react";
import { toReact } from "./to-react.ts";

export type AvatarProps = Omit<AvatarOptions, "imageFailed"> &
  AvatarAttrs & {
    ref?: Ref<HTMLSpanElement>;
  };

/** A photo, or initials when there is none or it fails to load. */
export function Avatar(props: AvatarProps): ReactNode {
  const { ref, ...rest } = props;
  // Keyed by the URL, so a new photo gets its own chance to load.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageFailed = failedSrc !== null && failedSrc === rest.src;
  const tree = renderAvatar({ ...rest, imageFailed }, rest);
  return toReact(tree, {
    root: { ref },
    image: { onError: () => setFailedSrc(rest.src ?? null) },
  });
}
