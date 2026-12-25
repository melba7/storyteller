// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useEffect, useState } from "react"

import { usePanelBeside } from "@/apple-look/player/usePanelBeside"
import { type StoredEpisode } from "@/modules/podcasts/library"

import { type PlayerPanel, useChosenPanel } from "./playerPanel"
import { useChapters } from "./useChapters"
import { useTranscript } from "./useTranscripts"
import { useUpNext } from "./useUpNext"

/** The chapters come a moment after the episode. So long their panel waits for them. */
const CHAPTERS_WAIT_MS = 6000

/**
 * What takes the picture's place in the player: what one opened, or what stands `beside` it by
 * itself (apple-look/player/panelBeside.ts), which is Up Next the first time.
 */
export function useShownPanel(
  episode: StoredEpisode,
  beside: boolean,
): PlayerPanel {
  const chosen = useChosenPanel()
  const queued = useUpNext().length > 0
  const heard = useTranscript(episode.id)?.state
  const none = useChapters(episode.id).length === 0
  // The episode whose chapters did not come although their panel waited for them.
  const [without, setWithout] = useState<string | null>(null)
  const noChapters = none && without === episode.id

  const panel = usePanelBeside<Exclude<PlayerPanel, "art">>({
    half: "podcasts",
    subject: `${episode.id} ${noChapters}`,
    beside,
    chosen,
    first: queued ? "queue" : null,
    has: (one) => {
      switch (one) {
        case "queue":
          return queued
        case "chapters":
          return !noChapters
        case "notes":
          return episode.notes !== ""
        case "transcript":
          return episode.transcriptUrl !== null || heard === "done"
        case "bookmarks":
          return true
      }
    },
  })
  const waiting = panel === "chapters" && none && !noChapters
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setTimeout(() => setWithout(episode.id), CHAPTERS_WAIT_MS)
    return () => clearTimeout(timer)
  }, [waiting, episode.id])
  return panel === "chapters" && noChapters ? "art" : panel
}
