// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ChapterPill } from "@/apple-look/player/ChapterPill"
import { type PlayerPanelContent } from "@/apple-look/player/PlayerPanel"
import type { PodcastChapter } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { ChapterList, ChapterShapes } from "./ChapterList"
import { usePlayingChapter } from "./PlayerNowPlaying"
import { BookmarksPage, NotesPage, PanelAction } from "./PlayerPages"
import { ClearQueue, PlayerQueue } from "./PlayerQueue"
import { type PlayerPanel } from "./playerPanel"

const HEADINGS = {
  queue: "Up Next",
  chapters: "Chapters",
  notes: "Notes",
  bookmarks: "Bookmarks",
} as const

/**
 * What stands in the picture's place: the queue under the pill of the chapter that plays, the
 * chapters, the notes or the bookmarks. Null for the picture.
 */
export function panelContent({
  panel,
  episode,
  show,
  chapters,
  onPanel,
}: {
  panel: PlayerPanel
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  onPanel: (panel: PlayerPanel) => void
}): PlayerPanelContent | null {
  if (panel === "art") return null
  const heading = HEADINGS[panel]
  if (panel === "queue") {
    return {
      key: panel,
      heading,
      action: <ClearQueue />,
      top:
        chapters.length > 0 ? (
          <PlayingChapter
            chapters={chapters}
            onPress={() => onPanel("chapters")}
          />
        ) : null,
      children: <PlayerQueue />,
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
        <NotesPage notes={episode.notes} />
      ),
  }
}

/** Drawn again only when another chapter begins. */
function PlayingChapter({
  chapters,
  onPress,
}: {
  chapters: readonly PodcastChapter[]
  onPress: () => void
}) {
  const title = usePlayingChapter(chapters)
  return title === null ? null : <ChapterPill title={title} onPress={onPress} />
}
