// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRef } from "react"

import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { useEpisode, usePageShow } from "./hooks"

export interface EpisodeOnPage {
  /** Null while nothing is known of it yet, and when it isn't in the library. */
  episode: StoredEpisode | null
  show: Show | null
  loading: boolean
  problem: string | null
}

/**
 * The episode a page shows, with its show. Beside a list another row can be tapped: the last episode
 * stays until the next one is read, so the page is never empty in between.
 */
export function useEpisodePage(id: string): EpisodeOnPage {
  const read = useEpisode(id)
  const last = useRef<StoredEpisode | null>(null)
  if (read.data) last.current = read.data
  const episode = read.data ?? (read.loading ? last.current : null)
  const show = usePageShow(episode?.showId ?? "")
  return {
    episode,
    show: show.data ?? null,
    loading: read.loading,
    problem: read.error,
  }
}
