// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ListMusic } from "lucide-react-native"
import { useMemo } from "react"
import { ScrollView, View } from "react-native"

import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { useFontScale } from "@/apple-look/useFontScale"
import { type UpNextItem } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { handOverEpisode } from "@/modules/podcasts/libraryQuery"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"
import {
  queueDateWords,
  queueDownloadWords,
} from "@/modules/podcasts/queueLook"
import { moveBetween, rowLabel } from "@/modules/podcasts/upNext"

import { DragList } from "./DragList"
import { EmptyState } from "./EmptyState"
import { takeOutOfUpNext } from "./EpisodeMenu"
import {
  QUEUE_TEXT_INSET,
  QueueRowContent,
  downloadChoice,
  playQueued,
  storedEpisode,
  useLeavePlayer,
} from "./QueueRow"
import { QueueRowSwipe } from "./QueueRowSwipe"
import { pick } from "./haptics"
import { useEpisodesByIds } from "./hooks"
import { useSheet } from "./playerSheetContext"
import { useDownloadStates } from "./useDownloads"
import { useQueueSpeed } from "./useListenSpeed"
import { useShowMap } from "./useShowMap"
import { moveQueued, useUpNext } from "./useUpNext"

/** What `DragList` keeps free under its rows by itself. */
const LIST_FOOT = 24

/**
 * "Up Next", in place of the artwork: the queue with its rows dragged by their handles, swiped to
 * download or remove, and held for a menu. It shares its data and its rows with the Up Next page.
 * "Clear Up Next" is in the player's "…" menu.
 */
export function PlayerQueue() {
  const fontScale = useFontScale()
  const sheet = useSheet()
  const queue = useUpNext()
  const speedOf = useQueueSpeed()
  const byId = useMemo(
    () => new Map(queue.map((item) => [item.id, item])),
    [queue],
  )
  const ids = useMemo(() => queue.map((item) => item.id), [queue])
  const episodes = useEpisodesByIds(ids).data
  const showById = useShowMap()
  const states = useDownloadStates(ids)
  const stateOf = (id: string) => states[ids.indexOf(id)]

  function reorder(next: string[]) {
    const move = moveBetween(ids, next)
    if (move) moveQueued(move.from, move.to)
  }

  return (
    <View className="flex-1">
      {queue.length === 0 ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          <EmptyState
            icon={ListMusic}
            title="Nothing in Up Next"
            body="Swipe an episode to the right to play it next."
            colors={sheet}
          />
        </ScrollView>
      ) : (
        // The rows are drawn on the sheet itself, in the sheet's colours, like the transcript.
        <View className="flex-1">
          <DragList
            onSheet={{ line: sheet.rest, grip: sheet.muted }}
            ids={ids}
            rowHeight={orderRowHeight(fontScale)}
            onChange={reorder}
            onDrop={pick}
            separatorInset={QUEUE_TEXT_INSET}
            footer={<View style={{ height: PANEL_FOOT - LIST_FOOT }} />}
            label={(id, index, count) => {
              const item = byId.get(id)
              if (!item) return ""
              const episode = storedEpisode(episodes, id)
              return rowLabel(item, index, count, speedOf(item), [
                queueDateWords(episode?.publishedAt ?? null, Date.now()),
                queueDownloadWords(stateOf(id)),
              ])
            }}
            actions={(id) => {
              const item = byId.get(id)
              const download =
                item &&
                downloadChoice(item, stateOf(id), storedEpisode(episodes, id))
              return [
                { name: "play", label: "Play now" },
                ...(download
                  ? [{ name: "download", label: download.title }]
                  : []),
                { name: "remove", label: "Remove" },
              ]
            }}
            onAction={(id, name) => {
              const item = byId.get(id)
              if (!item) return
              if (name === "remove") takeOutOfUpNext(id)
              else if (name === "play") void playQueued(item)
              else if (name === "download") {
                downloadChoice(
                  item,
                  stateOf(id),
                  storedEpisode(episodes, id),
                )?.run()
              }
            }}
            renderContent={(id) => {
              const item = byId.get(id)
              return item ? (
                <QueueRow
                  item={item}
                  speed={speedOf(item)}
                  episode={storedEpisode(episodes, id)}
                  show={showById.get(item.showId ?? "")}
                />
              ) : null
            }}
          />
        </View>
      )}
    </View>
  )
}

/** A tap plays the episode. Its page is in the menu of a held row. */
function QueueRow({
  item,
  speed,
  episode,
  show,
}: {
  item: UpNextItem
  speed: number
  episode: StoredEpisode | null | undefined
  show: Show | undefined
}) {
  const sheet = useSheet()
  const leave = useLeavePlayer()
  return (
    <QueueRowSwipe
      item={item}
      episode={episode}
      show={show}
      onOpen={
        episode
          ? () => {
              handOverEpisode(episode)
              leave.forEpisode(item.id)
            }
          : undefined
      }
      onShow={leave.forShow}
      onPress={() => {
        pick()
        void playQueued(item)
      }}
    >
      <QueueRowContent
        item={item}
        episode={episode}
        speed={speed}
        colors={{ ink: sheet.ink, muted: sheet.muted, tint: sheet.tint }}
      />
    </QueueRowSwipe>
  )
}
