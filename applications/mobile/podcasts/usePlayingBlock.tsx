// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { type PlayerBlockContent } from "@/apple-look/player/PlayerBlock"
import { PlayerVolume, VOLUME_HEIGHT } from "@/apple-look/player/PlayerVolume"
import { chapterArtwork } from "@/modules/podcasts/chapters"
import type { PodcastChapter } from "@/modules/podcasts/index"
import type { Show, StoredEpisode } from "@/modules/podcasts/library"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { dateWords } from "@/modules/podcasts/playerSheet"

import { Artwork } from "./Artwork"
import { PlayingTrack, usePlayingMarks } from "./PlayerNowPlaying"
import { PlayerToolbar } from "./PlayerToolbar"
import { PlayerTransport } from "./PlayerTransport"
import { type PlayerPanel } from "./playerPanel"
import { useChapters } from "./useChapters"

/** The show's small cover beside the title, where the big picture is the episode's own. */
const MARK = 60

export interface PlayingBlock {
  block: PlayerBlockContent
  chapters: readonly PodcastChapter[]
  /** The big picture: the chapter's own, the episode's or the show's. */
  picture: string | null
}

/**
 * The words and controls of the episode that plays. The player and the transcript of an open iPhone
 * Duo show the same ones at the same place, so that only the other half changes between them.
 */
export function usePlayingBlock({
  episode,
  show,
  lit,
  onPanel,
  onTranscript,
}: {
  episode: StoredEpisode
  show: Show | null
  /** What the other half shows, whose symbol is lit. */
  lit: PlayerPanel | "transcript"
  onPanel: (panel: PlayerPanel) => void
  onTranscript: () => void
}): PlayingBlock {
  const chapters = useChapters(episode.id)
  const marks = usePlayingMarks(episode.id, show)
  const cover = show?.imageUrl ?? episode.imageUrl ?? null
  // The chapter's own picture, which changes at a chapter and not on every tick.
  const chapterArt = usePlayerValue((v) => chapterArtwork(chapters, v.position))
  const picture = chapterArt ?? episode.imageUrl ?? cover
  const block: PlayerBlockContent = {
    over: dateWords(episode.publishedAt),
    title: episode.title,
    second: show ? { label: show.title } : null,
    mark:
      cover !== null && picture !== cover ? (
        <Artwork uri={cover} size={MARK} className="rounded-[5px] border-0" />
      ) : null,
    track: (
      <PlayingTrack
        episode={episode}
        show={show}
        chapters={chapters}
        marks={marks}
        onChapters={() => onPanel("chapters")}
      />
    ),
    transport: <PlayerTransport />,
    middle:
      VOLUME_HEIGHT > 0
        ? { height: VOLUME_HEIGHT, content: <PlayerVolume /> }
        : null,
    row: (
      <PlayerToolbar
        lit={lit}
        onPanel={onPanel}
        onTranscript={onTranscript}
        marks={marks}
      />
    ),
  }
  return { block, chapters, picture }
}
