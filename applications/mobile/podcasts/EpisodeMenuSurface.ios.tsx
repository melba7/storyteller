// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { TapMenu } from "@/apple-look/TapMenu"
import { layoutEntries } from "@/modules/podcasts/tapMenuEntries"

import { type SurfaceProps } from "./episodeMenuSurface.types"

/**
 * The menu as iOS draws it: what the row's swipes do as two buttons on top, then the other entries
 * in groups with a line between them, each with its symbol.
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
      entries={layoutEntries(layout)}
      onSelect={onSelect}
    />
  )
}
