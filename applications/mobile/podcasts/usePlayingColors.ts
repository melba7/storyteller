// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useMemo } from "react"

import {
  type PlayerColors,
  playerColors,
} from "@/apple-look/player/playerColors"
import { useCoverColors } from "@/apple-look/useCoverColors"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"

/** The player's colours for what plays: its show's cover, or the episode's own without a show. */
export function usePlayingColors(
  episode: Pick<StoredEpisode, "imageUrl"> | null,
  show: Show | null | undefined,
): PlayerColors {
  const cover = useCoverColors(
    show?.imageUrl ?? episode?.imageUrl ?? null,
    show?.artworkColor ?? null,
  )
  return useMemo(() => playerColors(cover), [cover])
}
