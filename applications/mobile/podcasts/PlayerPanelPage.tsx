// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"

import type { PodcastChapter } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { ChapterList } from "./ChapterList"
import {
  BookmarksPage,
  NotesPage,
  PanelTitle,
  type PlayerPanel,
} from "./PlayerPages"
import { PlayerQueue } from "./PlayerQueue"

/** What stands in the artwork's place: the queue, the chapters, the bookmarks or the notes. */
export function PlayerPanelPage({
  panel,
  episode,
  show,
  chapters,
  onDone,
}: {
  panel: PlayerPanel
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  /** Brings the artwork back. */
  onDone: () => void
}) {
  if (panel === "art") return <View className="flex-1" />
  if (panel === "queue") return <PlayerQueue />
  if (panel === "chapters") {
    return (
      <View className="flex-1">
        <PanelTitle title="Chapters" onDone={onDone} />
        <ChapterList episodeId={episode.id} chapters={chapters} />
      </View>
    )
  }
  if (panel === "bookmarks") {
    return <BookmarksPage episode={episode} show={show} onDone={onDone} />
  }
  return <NotesPage notes={episode.notes} onDone={onDone} />
}
