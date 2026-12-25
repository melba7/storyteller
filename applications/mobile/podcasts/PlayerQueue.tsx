// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ListMusic } from "lucide-react-native"
import { useMemo } from "react"
import { ScrollView, View, useWindowDimensions } from "react-native"

import { PANEL_FOOT } from "@/apple-look/player/PlayerPanel"
import { type UpNextItem } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"
import {
  queueDateWords,
  queueDownloadWords,
} from "@/modules/podcasts/queueLook"
import { moveBetween, rowLabel } from "@/modules/podcasts/upNext"

import { DragList } from "./DragList"
import { EmptyState } from "./EmptyState"
import { PanelAction } from "./PlayerPages"
import {
  QUEUE_ROW_HEIGHT,
  QUEUE_TEXT_INSET,
  QueueRowContent,
  downloadChoice,
  playQueued,
  storedEpisode,
  useLeavePlayerForEpisode,
} from "./QueueRow"
import { QueueRowSwipe } from "./QueueRowSwipe"
import { pick } from "./haptics"
import { useEpisodesByIds } from "./hooks"
import { useSheet } from "./playerSheetContext"
import { useDownloadStates } from "./useDownloads"
import { useQueueSpeed } from "./useListenSpeed"
import { confirmClear, moveQueued, removeQueued, useUpNext } from "./useUpNext"

/** What `DragList` keeps free under its rows by itself. */
const LIST_FOOT = 24

/** Clear, beside the panel's name. Nothing while the queue is empty. */
export function ClearQueue() {
  const count = useUpNext().length
  if (count === 0) return null
  return (
    <PanelAction
      title="Clear"
      accessibilityLabel="Clear Up Next"
      onPress={() => confirmClear(count)}
    />
  )
}

/**
 * "Up Next", in place of the artwork: the queue with its rows dragged by their handles, swiped to
 * download or remove, and held for a menu. It shares its data and its rows with the Up Next page.
 */
export function PlayerQueue() {
  const { fontScale } = useWindowDimensions()
  const sheet = useSheet()
  const queue = useUpNext()
  const speedOf = useQueueSpeed()
  const byId = useMemo(
    () => new Map(queue.map((item) => [item.id, item])),
    [queue],
  )
  const ids = useMemo(() => queue.map((item) => item.id), [queue])
  const episodes = useEpisodesByIds(ids).data
  const states = useDownloadStates(ids)
  const stateOf = (id: string) => states[ids.indexOf(id)]

  function reorder(next: string[]) {
    const move = moveBetween(ids, next)
    if (move) moveQueued(move.from, move.to)
  }

  return (
    <View className="flex-1">
      {queue.length === 0 ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <EmptyState
            icon={ListMusic}
            title="Nothing in Up Next"
            body="Swipe an episode in a list to the right, or tap its three dots, to play it next."
            colors={sheet}
          />
        </ScrollView>
      ) : (
        // The rows are drawn on the sheet itself, in the sheet's colours, like the transcript.
        <View className="flex-1">
          <DragList
            onSheet={{ line: sheet.rest, grip: sheet.muted }}
            ids={ids}
            rowHeight={rowHeightFor(QUEUE_ROW_HEIGHT, fontScale)}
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
              if (name === "remove") removeQueued(id)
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
}: {
  item: UpNextItem
  speed: number
  episode: StoredEpisode | null | undefined
}) {
  const sheet = useSheet()
  const leaveForEpisode = useLeavePlayerForEpisode()
  return (
    <QueueRowSwipe
      item={item}
      episode={episode}
      onOpen={episode ? () => leaveForEpisode(item.id) : undefined}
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
