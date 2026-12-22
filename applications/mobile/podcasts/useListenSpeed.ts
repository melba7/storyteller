// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import type { UpNextItem } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { speedFor } from "@/modules/podcasts/listenSpeed"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import type { ItemSpeed } from "@/modules/podcasts/upNext"

import { useShows } from "./hooks"

/**
 * The speed an episode plays at, for the time left it shows: the player's own for the episode
 * that is loaded, else its show's or the listener's.
 */
export function useEpisodeSpeed(
  episode: Pick<StoredEpisode, "id">,
  show: Show | null,
): number {
  return usePlayerValue((view) =>
    view.loaded && view.episode?.id === episode.id
      ? view.rate
      : speedFor(show?.settings.speed, view.listenerSpeed),
  )
}

/** The speed each item of Up Next will play at. */
export function useQueueSpeed(): ItemSpeed {
  const shows = useShows().data
  const listenerSpeed = usePlayerValue((view) => view.listenerSpeed)
  return useMemo(() => {
    const own = new Map(shows?.map((show) => [show.id, show.settings.speed]))
    return ({ showId }: UpNextItem) =>
      speedFor(showId ? own.get(showId) : null, listenerSpeed)
  }, [shows, listenerSpeed])
}
