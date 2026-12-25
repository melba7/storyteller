// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { usePlayerColors } from "@/apple-look/player/PlayerGround"
import { type SheetColors } from "@/modules/podcasts/playerSheet"

/** The colours of the player or the transcript around the caller (apple-look/player). */
export function useSheet(): SheetColors {
  return usePlayerColors()
}
