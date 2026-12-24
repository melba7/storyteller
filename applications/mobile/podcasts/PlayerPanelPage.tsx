// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  ReduceMotion,
  type SharedValue,
  useReducedMotion,
} from "react-native-reanimated"

import type { PodcastChapter } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { ChapterList } from "./ChapterList"
import {
  BookmarksPage,
  NotesPage,
  PanelTitle,
  type PlayerPanel,
} from "./PlayerPages"
import { PlayerPanelHeader } from "./PlayerPanelHeader"
import { PlayerQueue } from "./PlayerQueue"

/** How a panel comes: it fades in and rises a little, without a bounce. */
const RISE = FadeInDown.springify()
  .duration(350)
  .dampingRatio(1)
  .withInitialValues({ transform: [{ translateY: 16 }] })
/** With Reduce Motion it only fades. */
const FADE_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never)
const FADE_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never)

/**
 * What stands in the artwork's place: the small header and under it the queue, the chapters,
 * the bookmarks or the notes.
 */
export function PlayerPanelPage({
  panel,
  episode,
  show,
  chapters,
  artwork,
  progress,
  inset,
  onPanel,
  onShow,
}: {
  panel: PlayerPanel
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  /** The picture of the header's thumbnail: the big artwork's. */
  artwork: string | null
  progress: SharedValue<number>
  /** The header's extra room at the left. */
  inset: number
  onPanel: (panel: PlayerPanel) => void
  onShow: () => void
}) {
  const reduceMotion = useReducedMotion()
  if (panel === "art") return <View className="flex-1" />
  return (
    <View className="flex-1">
      <Animated.View entering={FADE_IN} exiting={FADE_OUT}>
        <PlayerPanelHeader
          uri={artwork}
          title={episode.title}
          show={show?.title ?? null}
          progress={progress}
          inset={inset}
          onPanel={onPanel}
          onShow={onShow}
        />
      </Animated.View>
      {/* A new one for each panel, so one fades out as the next comes in. */}
      <Animated.View
        key={panel}
        style={{ flex: 1 }}
        entering={reduceMotion ? FADE_IN : RISE}
        exiting={FADE_OUT}
      >
        <PanelContent
          panel={panel}
          episode={episode}
          show={show}
          chapters={chapters}
          onDone={() => onPanel("art")}
        />
      </Animated.View>
    </View>
  )
}

function PanelContent({
  panel,
  episode,
  show,
  chapters,
  onDone,
}: {
  panel: Exclude<PlayerPanel, "art">
  episode: StoredEpisode
  show: Show | null
  chapters: readonly PodcastChapter[]
  /** Brings the artwork back. */
  onDone: () => void
}) {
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
