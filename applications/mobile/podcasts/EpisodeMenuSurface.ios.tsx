// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { TapMenu } from "@/apple-look/TapMenu"

import { type SurfaceProps } from "./episodeMenuSurface.types"

/**
 * The menu as iOS draws it: Save and Share as a row of buttons on top, then the other entries in
 * groups with a line between them, each with its symbol.
 */
export function EpisodeMenuSurface({
  layout,
  label,
  onSelect,
  tint,
  children,
}: SurfaceProps) {
  return (
    <TapMenu
      trigger={children}
      label={label}
      tint={tint}
      entries={[
        { id: "top", title: "", drawn: "row", entries: layout.top },
        ...layout.groups.map((entries, index) => ({
          id: `group-${index}`,
          title: "",
          drawn: "section" as const,
          entries,
        })),
      ]}
      onSelect={onSelect}
    />
  )
}
