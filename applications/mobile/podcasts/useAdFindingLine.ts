// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { playerAdLine } from "@/modules/podcasts/adLine"
import { skippingAnyFor } from "@/modules/podcasts/downloads"
import { Podcasts } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"

import { useMainAdSettings } from "./useAdSettings"
import { useAdsInfo } from "./useAds"
import { useDownload } from "./useDownloads"
import { useTranscript } from "./useTranscripts"

/**
 * How ad finding is going for this episode, only while Skip ads is on: "Finding ads, 40%
 * transcribed", "3 ads found", "Your Mac's marks", the reason ads can't be found, or that a plain
 * stream can't be skipped. Empty when there is nothing to say. The player says it between its two
 * times while it goes on, and at the head of its "…" menu when it is done.
 */
export function useAdFindingLine(
  episode: Pick<StoredEpisode, "id">,
  show: Show | null,
): string {
  const main = useMainAdSettings(episode.id)
  const skipAds = main !== null && skippingAnyFor(show?.settings, main)
  const download = useDownload(episode.id)
  const transcript = useTranscript(episode.id)
  const ads = useAdsInfo(episode.id)
  const streamsPlain = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.streamsPlain,
  )
  const checkingStart = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.checkingStart,
  )
  const macMarks = usePlayerValue(
    (view) => view.episode?.id === episode.id && view.macMarks,
  )
  if (Podcasts === null) return ""
  return playerAdLine({
    episodeId: episode.id,
    skipAds,
    download,
    transcript,
    ads,
    streamsPlain,
    checkingStart,
    macMarks,
  })
}
