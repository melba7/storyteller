// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ListMusic, Trash2 } from "lucide-react-native"
import { useMemo } from "react"
import { ScrollView, View, useWindowDimensions } from "react-native"
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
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
import { PANEL_TITLE_MAX_SCALE, PanelTitle } from "./PlayerPages"
import { PressableScale } from "./PressableScale"
import {
  type DownloadChoice,
  DownloadSwipeButton,
  QUEUE_ACTION_WIDTH,
  QUEUE_ROW_HEIGHT,
  QUEUE_TEXT_INSET,
  QueueRowContent,
  downloadChoice,
  openQueueMenu,
  playQueued,
  storedEpisode,
  useLeavePlayerForEpisode,
} from "./QueueRow"
import { pick } from "./haptics"
import { useEpisodesByIds } from "./hooks"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { useDownloadStates } from "./useDownloads"
import { useQueueSpeed } from "./useListenSpeed"
import { useSwipeRow } from "./useSwipeRow"
import { confirmClear, moveQueued, removeQueued, useUpNext } from "./useUpNext"

/**
 * "Up Next", in place of the artwork: the queue with its rows dragged by their handles, swiped
 * left to download or remove, held for a menu, and a Clear button. It shares its data and its
 * rows' look with the Up Next page.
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
      <PanelTitle
        title="Up Next"
        right={
          queue.length === 0 ? undefined : (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Clear Up Next"
              onPress={() => confirmClear(queue.length)}
            >
              <View className="min-h-11 justify-center px-2">
                <Text
                  className="font-semibold"
                  style={{ color: sheet.tint }}
                  maxFontSizeMultiplier={PANEL_TITLE_MAX_SCALE}
                >
                  Clear
                </Text>
              </View>
            </PressableScale>
          )
        }
      />
      {queue.length === 0 ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <EmptyState
            icon={ListMusic}
            title="Nothing is queued"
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
                  download={downloadChoice(
                    item,
                    stateOf(id),
                    storedEpisode(episodes, id),
                  )}
                />
              ) : null
            }}
          />
        </View>
      )}
    </View>
  )
}

function QueueRow({
  item,
  speed,
  episode,
  download,
}: {
  item: UpNextItem
  speed: number
  episode: StoredEpisode | null | undefined
  download: DownloadChoice | null
}) {
  const sheet = useSheet()
  const leaveForEpisode = useLeavePlayerForEpisode()
  const { ref, opened, closed } = useSwipeRow()
  function remove(methods: SwipeableMethods) {
    pick()
    methods.close()
    removeQueued(item.id)
  }
  return (
    <Swipeable
      ref={ref}
      onSwipeableWillOpen={opened}
      onSwipeableWillClose={closed}
      // Further than the buttons there is nothing to pull out beside them.
      overshootRight={false}
      renderRightActions={(_progress, translation, methods) => (
        <RightActions
          title={item.title}
          download={download}
          translation={translation}
          onDownload={() => {
            pick()
            methods.close()
            download?.run()
          }}
          onRemove={() => remove(methods)}
        />
      )}
    >
      <PressableScale
        size="row"
        // The press ticks itself.
        haptic={false}
        className={`h-full ${rowPress(sheet.ink)}`}
        style={{ flex: 1 }}
        accessibilityRole="button"
        accessibilityLabel={`Play ${item.title} now`}
        onPress={() => {
          pick()
          void playQueued(item)
        }}
        onLongPress={() =>
          openQueueMenu(
            item,
            download,
            episode ? () => leaveForEpisode(item.id) : undefined,
          )
        }
      >
        <QueueRowContent
          item={item}
          episode={episode}
          speed={speed}
          colors={{ ink: sheet.ink, muted: sheet.muted, tint: sheet.tint }}
        />
      </PressableScale>
    </Swipeable>
  )
}

/**
 * Download and Remove, just right of the row, and moving with it. A row has no background here
 * (the sheet's own colours show), so actions that lie still under the row would show through it.
 */
function RightActions({
  title,
  download,
  translation,
  onDownload,
  onRemove,
}: {
  title: string
  download: DownloadChoice | null
  translation: SharedValue<number>
  onDownload: () => void
  onRemove: () => void
}) {
  const sheet = useSheet()
  const width = QUEUE_ACTION_WIDTH * (download ? 2 : 1)
  const beside = useAnimatedStyle(() => ({
    transform: [{ translateX: width + translation.get() }],
  }))
  return (
    <Animated.View className="flex-row" style={[{ width }, beside]}>
      {download ? (
        <DownloadSwipeButton
          choice={download}
          title={title}
          onPress={onDownload}
          colors={{ fill: sheet.rest, ink: sheet.ink }}
        />
      ) : null}
      <Button
        variant="destructive"
        className="h-full w-20 flex-col gap-1 rounded-none px-1"
        accessibilityLabel={`Remove ${title} from Up Next`}
        onPress={onRemove}
      >
        <Icon as={Trash2} size={20} className="text-white" />
        <Text className="text-xs" maxFontSizeMultiplier={1.5}>
          Remove
        </Text>
      </Button>
    </Animated.View>
  )
}
