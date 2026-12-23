// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { Stack, useRouter, useSegments } from "expo-router"
import { StatusBar } from "expo-status-bar"
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ListEnd,
  Trash2,
} from "lucide-react-native"
import { useMemo } from "react"
import { View, useWindowDimensions } from "react-native"
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Text } from "@/components/ui/text"
import { Podcasts, type UpNextItem } from "@/modules/podcasts/index"
import { OwnSwipeView } from "@/modules/podcasts/ownSwipeView"
import { rowHeightFor } from "@/modules/podcasts/playerFrame"
import { SEARCH_HREF, episodeHref, pushOnce } from "@/modules/podcasts/routes"
import {
  itemDetails,
  moveBetween,
  outsideQueue,
  progressFraction,
  rowLabel,
  upNextSummary,
} from "@/modules/podcasts/upNext"

import { Artwork } from "./Artwork"
import { DragList, type RowAction } from "./DragList"
import { EmptyState } from "./EmptyState"
import { EpisodeRow } from "./EpisodeRow"
import { PressableScale } from "./PressableScale"
import { ReadyBar } from "./ReadyBar"
import { BelowBar, ScreenBar } from "./ScreenBar"
import { pick } from "./haptics"
import { useEpisodesByIds, useShows } from "./hooks"
import { useUpNextShelf } from "./useHome"
import { useQueueSpeed } from "./useListenSpeed"
import { useStatusBarStyle } from "./usePodcastsTheme"
import { useSwipeRow } from "./useSwipeRow"
import {
  confirmClear,
  moveQueued,
  moveToEnd,
  removeQueued,
  useUpNext,
  useUpNextLoaded,
} from "./useUpNext"

const ROW_HEIGHT = 76
const ART = 56

const ACTIONS: RowAction[] = [
  { name: "playNext", label: "Play Next" },
  { name: "playLast", label: "Play Last" },
  { name: "remove", label: "Remove" },
]

/**
 * The Up Next page (Home's "Up Next >" and Library's Up Next row): the episodes that play after the current one, in order. Drag a row by its
 * handle (or use VoiceOver's Move up and Move down) to reorder; swipe right for Play Next
 * and Play Last, left for Remove. Tapping a row opens the episode.
 */
export function UpNext() {
  const { fontScale } = useWindowDimensions()
  const statusBarStyle = useStatusBarStyle()
  const router = useRouter()
  const queue = useUpNext()
  const speedOf = useQueueSpeed()
  const loaded = useUpNextLoaded()
  const byId = useMemo(
    () => new Map(queue.map((item) => [item.id, item])),
    [queue],
  )
  const ids = useMemo(() => queue.map((item) => item.id), [queue])
  const episodes = useEpisodesByIds(ids)
  const shelfAll = useUpNextShelf().data
  const shelf = useMemo(
    () => outsideQueue(shelfAll ?? [], queue),
    [shelfAll, queue],
  )
  const shows = useShows()
  const showById = useMemo(
    () => new Map((shows.data ?? []).map((show) => [show.id, show])),
    [shows.data],
  )
  const inLibrary = useMemo(
    () => new Set((episodes.data ?? []).map((episode) => episode.id)),
    [episodes.data],
  )

  function reorder(next: string[]) {
    const move = moveBetween(ids, next)
    if (move) moveQueued(move.from, move.to)
  }

  function act(id: string, name: string) {
    const item = byId.get(id)
    if (!item) return
    pick()
    if (name === "playNext") moveToEnd(item, "next")
    else if (name === "playLast") moveToEnd(item, "last")
    else if (name === "remove") removeQueued(id)
  }

  return (
    <>
      {Podcasts === null ? (
        <BelowBar>
          <EmptyState
            icon={ListEnd}
            title="Up Next needs the iOS app"
            body="This version of the app can't play podcasts."
          />
        </BelowBar>
      ) : !loaded && queue.length === 0 ? null : queue.length === 0 &&
        shelf.length === 0 ? (
        <BelowBar>
          <EmptyState
            icon={ListEnd}
            title="Nothing in Up Next"
            body="Swipe an episode to the right to play it next, or tap its three dots for more. The next episode then starts by itself when the current one ends."
            action={{
              label: "Find an episode",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        </BelowBar>
      ) : (
        <DragList
          header={
            <View className="gap-1 pt-2 pb-2">
              <Text className="text-2xl font-bold" accessibilityRole="header">
                Playing Next
              </Text>
              <Text
                className="text-muted-foreground text-sm"
                accessibilityLabel={
                  queue.length === 0 ? undefined : upNextSummary(queue, speedOf)
                }
              >
                {queue.length === 0
                  ? "Nothing queued. Swipe an episode to the right to play it next, or tap its three dots."
                  : upNextSummary(queue, speedOf)}
              </Text>
              <ReadyBar />
            </View>
          }
          footer={
            shelf.length > 0 ? (
              <View className="pt-6 pb-6">
                <Text className="text-2xl font-bold" accessibilityRole="header">
                  Next from your shows
                </Text>
                {shelf.map(({ episode }) => {
                  const show = showById.get(episode.showId)
                  return show ? (
                    <EpisodeRow
                      key={episode.id}
                      artwork
                      episode={episode}
                      show={show}
                    />
                  ) : null
                })}
              </View>
            ) : null
          }
          ids={ids}
          rowHeight={rowHeightFor(ROW_HEIGHT, fontScale)}
          onChange={reorder}
          onDrop={pick}
          label={(id, index, count) => {
            const item = byId.get(id)
            return item ? rowLabel(item, index, count, speedOf(item)) : ""
          }}
          actions={ACTIONS}
          onAction={act}
          renderContent={(id) => {
            const item = byId.get(id)
            return item ? (
              <OwnSwipeView>
                <QueueRow
                  item={item}
                  speed={speedOf(item)}
                  openable={inLibrary.has(id)}
                />
              </OwnSwipeView>
            ) : null
          }}
        />
      )}
      <StatusBar style={statusBarStyle} verticalBarBehaviorIOS="automatic" />
      <ScreenBar
        large
        title="Up Next"
        right={
          <Stack.Toolbar.Button
            hidden={queue.length === 0}
            accessibilityLabel="Clear Up Next"
            onPress={() => confirmClear(queue.length)}
          >
            Clear
          </Stack.Toolbar.Button>
        }
      />
    </>
  )
}

function QueueRow({
  item,
  speed,
  openable,
}: {
  item: UpNextItem
  speed: number
  openable: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const { ref, opened, closed } = useSwipeRow()
  const progress = progressFraction(item.position, item.duration)
  const details = itemDetails(item, speed)

  function playNext(methods: SwipeableMethods) {
    pick()
    methods.close()
    moveToEnd(item, "next")
  }
  function playLast(methods: SwipeableMethods) {
    pick()
    methods.close()
    moveToEnd(item, "last")
  }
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
      // The swipe actions are 80 points wide, so they keep a small padding of their own (the
      // shared Button's is too wide for "Play Next") and a solid background behind the row.
      renderLeftActions={(_progress, _translation, methods) => (
        <View className="flex-row">
          <Button
            className="h-full w-20 flex-col gap-1 rounded-none px-1"
            accessibilityLabel={`Play ${item.title} next`}
            onPress={() => playNext(methods)}
          >
            <Icon
              as={ArrowUpToLine}
              size={20}
              className="text-primary-foreground"
            />
            <Text className="text-center text-xs" maxFontSizeMultiplier={1.5}>
              Play Next
            </Text>
          </Button>
          <Button
            variant="secondary"
            className="bg-secondary h-full w-20 flex-col gap-1 rounded-none px-1"
            accessibilityLabel={`Play ${item.title} last`}
            onPress={() => playLast(methods)}
          >
            <Icon
              as={ArrowDownToLine}
              size={20}
              className="text-secondary-foreground"
            />
            <Text
              className="text-secondary-foreground text-center text-xs"
              maxFontSizeMultiplier={1.5}
            >
              Play Last
            </Text>
          </Button>
        </View>
      )}
      renderRightActions={(_progress, _translation, methods) => (
        <Button
          variant="destructive"
          className="h-full w-20 flex-col gap-1 rounded-none px-1"
          accessibilityLabel={`Remove ${item.title} from Up Next`}
          onPress={() => remove(methods)}
        >
          <Icon as={Trash2} size={20} className="text-white" />
          <Text className="text-center text-xs" maxFontSizeMultiplier={1.5}>
            Remove
          </Text>
        </Button>
      )}
    >
      {/* Solid, so the swipe buttons don't show through the row as it gives way. */}
      <View className="bg-background h-full">
        <PressableScale
          size="row"
          className="active:bg-secondary h-full rounded-xl"
          style={{ flex: 1 }}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${details}`}
          disabled={!openable}
          onPress={() => pushOnce(router, episodeHref(segments, item.id))}
        >
          <View className="flex-1 flex-row items-center gap-3">
            <Artwork
              uri={item.artworkUrl ?? null}
              size={ART}
              className="rounded-lg"
            />
            <View className="flex-1 gap-1">
              <Text
                className="font-semibold"
                numberOfLines={2}
                maxFontSizeMultiplier={1.5}
              >
                {item.title}
              </Text>
              {details ? (
                <Text
                  className="text-muted-foreground text-sm"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.5}
                >
                  {details}
                </Text>
              ) : null}
              {progress === null ? null : (
                <View className="bg-foreground/10 h-0.5 overflow-hidden rounded-full">
                  <View
                    className="bg-primary h-0.5"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </View>
              )}
            </View>
          </View>
        </PressableScale>
      </View>
    </Swipeable>
  )
}
