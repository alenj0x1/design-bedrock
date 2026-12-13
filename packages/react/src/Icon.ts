import { type IconName, renderIcon } from "@design-bedrock/core";
import type { ReactNode } from "react";
import { toReact } from "./to-react.ts";

export interface IconProps {
  name: IconName;
  /** Makes the icon an image with this name; leave it out when text next to it says the same. */
  label?: string | null;
  id?: string;
}

export function Icon(props: IconProps): ReactNode {
  return toReact(renderIcon(props));
}
