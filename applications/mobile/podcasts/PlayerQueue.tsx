// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { ListMusic, Trash2 } from "lucide-react-native"
import { useMemo } from "react"
import { Alert, ScrollView, View, useWindowDimensions } from "react-native"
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
import { getEpisode, getShow } from "@/modules/podcasts/db"
import { type UpNextItem } from "@/modules/podcasts/index"
import { readableError } from "@/modules/podcasts/nativeError"
import { episodeFromQueueItem } from "@/modules/podcasts/playback"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"
import { player } from "@/modules/podcasts/playerInstance"
import { itemDetails, moveBetween } from "@/modules/podcasts/upNext"

import { Artwork } from "./Artwork"
import { DragList } from "./DragList"
import { EmptyState } from "./EmptyState"
import { PANEL_TITLE_MAX_SCALE, PanelTitle } from "./PlayerPages"
import { PressableScale } from "./PressableScale"
import { pick } from "./haptics"
import { useSheet } from "./playerSheetContext"
import { rowPress } from "./rowPress"
import { useQueueSpeed } from "./useListenSpeed"
import { useSwipeRow } from "./useSwipeRow"
import { confirmClear, moveQueued, removeQueued, useUpNext } from "./useUpNext"

const ROW_HEIGHT = 64
const ART = 48
const REMOVE_WIDTH = 80

/**
 * "Playing Next", in place of the artwork: the Up Next queue with its rows dragged by their
 * handles, swiped left to remove, and a Clear button. It shares its data with the Up Next page.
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

  function reorder(next: string[]) {
    const move = moveBetween(ids, next)
    if (move) moveQueued(move.from, move.to)
  }

  return (
    <View className="flex-1">
      <PanelTitle
        title="Playing Next"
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
            rowHeight={rowHeightFor(ROW_HEIGHT, fontScale)}
            onChange={reorder}
            onDrop={pick}
            label={(id, index, count) => {
              const item = byId.get(id)
              return item
                ? `${item.title}. ${itemDetails(item, speedOf(item))}. ${index + 1} of ${count}`
                : ""
            }}
            actions={[
              { name: "play", label: "Play now" },
              { name: "remove", label: "Remove" },
            ]}
            onAction={(id, name) => {
              if (name === "remove") removeQueued(id)
              else if (name === "play") {
                const item = byId.get(id)
                if (item) void playQueued(item)
              }
            }}
            renderContent={(id) => {
              const item = byId.get(id)
              return item ? (
                <QueueRow item={item} speed={speedOf(item)} />
              ) : null
            }}
          />
        </View>
      )}
    </View>
  )
}

/** Plays a queued episode now; Swift takes it out of the queue as it starts. */
async function playQueued(item: UpNextItem) {
  try {
    // A preview episode, or one of a show unfollowed since, plays from its queue item, the
    // way Swift plays it when Up Next moves on by itself.
    const episode = (await getEpisode(item.id)) ?? episodeFromQueueItem(item)
    const show = episode.showId ? await getShow(episode.showId) : null
    await player.playEpisode(episode, show)
  } catch (cause) {
    Alert.alert("Couldn't play the episode", readableError(cause))
  }
}

function QueueRow({ item, speed }: { item: UpNextItem; speed: number }) {
  const sheet = useSheet()
  const { ref, opened, closed } = useSwipeRow()
  function remove(methods: SwipeableMethods) {
    pick()
    methods.close()
    removeQueued(item.id)
  }
  const line = itemDetails(item, speed)
  return (
    <Swipeable
      ref={ref}
      onSwipeableWillOpen={opened}
      onSwipeableWillClose={closed}
      // Further than the button there is nothing to pull out beside it.
      overshootRight={false}
      renderRightActions={(_progress, translation, methods) => (
        <RemoveAction
          title={item.title}
          translation={translation}
          onPress={() => remove(methods)}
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
      >
        <View className="flex-1 flex-row items-center gap-3">
          <Artwork
            uri={item.artworkUrl ?? null}
            size={ART}
            className="rounded-lg"
          />
          <View className="flex-1">
            <Text
              className="font-semibold"
              style={{ color: sheet.ink }}
              numberOfLines={2}
              maxFontSizeMultiplier={1.5}
            >
              {item.title}
            </Text>
            {line === "" ? null : (
              <Text
                className="text-sm"
                style={{ color: sheet.muted }}
                numberOfLines={1}
                maxFontSizeMultiplier={1.5}
              >
                {line}
              </Text>
            )}
          </View>
        </View>
      </PressableScale>
    </Swipeable>
  )
}

/**
 * Remove, just right of the row, and moving with it. A row has no background here (the sheet's
 * own colours show), so an action that lies still under the row would show through it.
 */
function RemoveAction({
  title,
  translation,
  onPress,
}: {
  title: string
  translation: SharedValue<number>
  onPress: () => void
}) {
  const beside = useAnimatedStyle(() => ({
    transform: [{ translateX: REMOVE_WIDTH + translation.get() }],
  }))
  return (
    <Animated.View style={[{ width: REMOVE_WIDTH }, beside]}>
      <Button
        variant="destructive"
        className="h-full w-full flex-col gap-1 rounded-none px-1"
        accessibilityLabel={`Remove ${title} from Up Next`}
        onPress={onPress}
      >
        <Icon as={Trash2} size={20} className="text-white" />
        <Text className="text-xs" maxFontSizeMultiplier={1.5}>
          Remove
        </Text>
      </Button>
    </Animated.View>
  )
}
