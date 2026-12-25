// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { type PlayerPanelContent } from "@/apple-look/player/PlayerPanel"
import type { PodcastChapter } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { ChapterList, ChapterShapes } from "./ChapterList"
import { BookmarksPage, NotesPage, PanelAction } from "./PlayerPages"
import { PlayerQueue } from "./PlayerQueue"
import { TranscriptPanel, TranscriptSearch } from "./TranscriptPanel"
import { type PlayerPanel } from "./playerPanel"
import { type Reading } from "./useReading"

const HEADINGS = {
  queue: "Up Next",
  chapters: "Chapters",
  notes: "Notes",
  bookmarks: "Bookmarks",
  transcript: "Transcript",
} as const

/**
 * What stands in the picture's place, or null for the picture. All of them have one head. The queue
 * and the transcript are closed by their lit button in the last row, and the others by Done.
 */
export function panelContent({
  panel,
  episode,
  show,
  chapters,
  reading,
  onPanel,
}: {
  panel: PlayerPanel
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  reading: Reading
  onPanel: (panel: PlayerPanel) => void
}): PlayerPanelContent | null {
  if (panel === "art") return null
  const heading = HEADINGS[panel]
  if (panel === "queue") {
    return { key: panel, heading, children: <PlayerQueue /> }
  }
  if (panel === "transcript") {
    return {
      key: panel,
      heading,
      action: <TranscriptSearch reading={reading} />,
      children: (
        <TranscriptPanel key={episode.id} episode={episode} reading={reading} />
      ),
    }
  }
  return {
    key: panel,
    heading,
    action: (
      <PanelAction
        title="Done"
        accessibilityLabel={`Close ${heading} and show the artwork`}
        onPress={() => onPanel("art")}
      />
    ),
    children:
      panel === "chapters" ? (
        chapters.length === 0 ? (
          <ChapterShapes />
        ) : (
          <ChapterList episodeId={episode.id} chapters={chapters} />
        )
      ) : panel === "bookmarks" ? (
        <BookmarksPage episode={episode} show={show} />
      ) : (
        <NotesPage episode={episode} show={show} />
      ),
  }
}
