import { cn } from "cn";

import { colorVar } from "../domain/colors";
import type { Tag } from "../domain/types";

/** Pontinho com a cor do rótulo. O nome vai sempre junto: a cor sozinha não diz qual é. */
export const TagDot = ({ color, className }: { color: string; className?: string }) => (
  <span
    aria-hidden
    className={cn("inline-block size-2.5 shrink-0 rounded-full", className)}
    style={{ background: colorVar(color) }}
  />
);

export const TagName = ({ tag }: { tag: Tag }) => (
  <span className="inline-flex min-w-0 items-center gap-1.5">
    <TagDot color={tag.color} />
    <span className="truncate">{tag.name}</span>
  </span>
);
