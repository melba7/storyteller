// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useMemo } from "react"

import { usePlayerSpot } from "@/apple-look/player/PlayerGround"
import { PlayerTrack } from "@/apple-look/player/PlayerTrack"
import { type AdMark, adMarks, adRows } from "@/modules/podcasts/ads"
import { currentChapterIndex } from "@/modules/podcasts/chapters"
import type { PodcastChapter } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { chapterCuts } from "@/modules/podcasts/playerLook"

import { usePlayerNote } from "./PlayerNoteSlot"
import { useEffectiveAdSettings } from "./useAdSettings"
import { useAdsFile } from "./useAds"

/** Narrower than this a note with two buttons needs the room of the times beside it. */
const ROOM_FOR_ALL = 440

/** Where the ads of what plays lie on the track. Worked out only when they or the length change. */
export function usePlayingMarks(
  episodeId: string,
  show: Show | null,
): AdMark[] {
  const duration = usePlayerValue((v) => v.duration)
  // Ads are kept under the native id, which differs from the episode's after a preview follows.
  const adsFile = useAdsFile(usePlayerValue((v) => nativeIdFor(v, episodeId)))
  const { skipAds, skipOwnPlugs, skipPromos, skipCredits } =
    useEffectiveAdSettings(show)
  return useMemo(
    () =>
      adsFile
        ? adMarks(
            adRows(adsFile, { skipAds, skipOwnPlugs, skipPromos, skipCredits }),
            duration,
          )
        : [],
    [adsFile, skipAds, skipOwnPlugs, skipPromos, skipCredits, duration],
  )
}

/** The name of the chapter that plays, or null without chapters. */
export function usePlayingChapter(
  chapters: readonly PodcastChapter[],
): string | null {
  const index = usePlayerValue((v) => currentChapterIndex(chapters, v.position))
  if (chapters.length === 0) return null
  return index === null ? "Chapters" : (chapters[index]?.title ?? "Chapters")
}

/** The track with the ads and chapters of what plays, and between its times what there is to say. */
export function PlayingTrack({
  episode,
  show,
  chapters,
  marks,
  onChapters,
}: {
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  marks: readonly AdMark[]
  onChapters: () => void
}) {
  const position = usePlayerValue((v) => v.position)
  const speed = usePlayerValue((v) => v.rate)
  const duration = usePlayerValue((v) => v.duration)
  const cuts = useMemo(
    () => chapterCuts(chapters, duration),
    [chapters, duration],
  )
  const ads = useMemo(
    () =>
      marks.map(({ left, width, skipped, unsure }) => ({
        left,
        width,
        faint: unsure || !skipped,
      })),
    [marks],
  )
  const { width } = usePlayerSpot()
  const chapter = usePlayingChapter(chapters)
  const note = usePlayerNote(episode, show, chapter, onChapters)
  return (
    <PlayerTrack
      position={position}
      duration={duration}
      speed={speed}
      onSeek={(seconds) => void player.seekTo(seconds)}
      cuts={cuts}
      ads={ads}
      middle={note.node}
      middleWide={note.wide && width < ROOM_FOR_ALL}
    />
  )
}
