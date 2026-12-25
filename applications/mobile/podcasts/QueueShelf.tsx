// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Play } from "lucide-react-native"
import { useMemo } from "react"
import { FlatList, Pressable, StyleSheet, View } from "react-native"

import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { pagesOfRows } from "@/modules/podcasts/homeLook"
import { type UpNextItem } from "@/modules/podcasts/index"
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"

import {
  QUEUE_ROW_HEIGHT,
  QUEUE_TEXT_INSET,
  QueueRowContent,
  downloadChoice,
  openQueueMenu,
  playQueued,
  storedEpisode,
} from "./QueueRow"
import { SFIcon } from "./SFIcon"
import { ShelfRoom } from "./ShelfRoom"
import { useEpisodesByIds } from "./hooks"
import { useDownloadStates } from "./useDownloads"
import { useQueueSpeed } from "./useListenSpeed"
import { useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { useShelfTile } from "./useTiles"

/** How many of the queue Home shows; its own page has all of it. */
const NEXT = 9
/** The disc of a row's play button. */
const DISC = 30

/**
 * The next episodes of Up Next in rows of the queue's own look, three under each other and more to
 * the side. A tap opens the episode with the queue beside it, the button plays it now, and holding
 * a row opens the queue's menu.
 */
export function QueueShelf({ queue }: { queue: readonly UpNextItem[] }) {
  const router = useRouter()
  const segments = useSegments()
  const { ink, quiet, accent, pill, line } = useTone()
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<UpNextItem[]>>(step)
  const speedOf = useQueueSpeed()
  const next = useMemo(() => queue.slice(0, NEXT), [queue])
  const ids = useMemo(() => next.map((item) => item.id), [next])
  const episodes = useEpisodesByIds(ids).data
  const states = useDownloadStates(ids)
  const columns = pagesOfRows(next)

  function rowOf(item: UpNextItem, last: boolean) {
    const episode = storedEpisode(episodes, item.id)
    const open = episode
      ? () => pushOnce(router, episodeHref(segments, item.id, "up-next"))
      : undefined
    return (
      <View
        key={item.id}
        className="flex-row items-center"
        style={{ height: QUEUE_ROW_HEIGHT }}
      >
        <Pressable
          className="flex-1 active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${item.showTitle}`}
          onPress={open ?? (() => void playQueued(item))}
          onLongPress={() =>
            openQueueMenu(
              item,
              downloadChoice(item, states[ids.indexOf(item.id)], episode),
              open,
            )
          }
        >
          <QueueRowContent
            item={item}
            episode={episode}
            speed={speedOf(item)}
            colors={{ ink, muted: quiet, tint: accent }}
          />
        </Pressable>
        <Pressable
          className="items-center justify-center active:opacity-60"
          style={{
            width: BUTTON.touch,
            height: BUTTON.touch,
            marginRight: (DISC - BUTTON.touch) / 2,
          }}
          accessibilityRole="button"
          accessibilityLabel={`Play ${item.title}`}
          onPress={() => void playQueued(item)}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{ width: DISC, height: DISC, backgroundColor: pill }}
          >
            <SFIcon
              name="play.fill"
              size={12}
              color={accent}
              fallback={Play}
              filled
            />
          </View>
        </Pressable>
        {last ? null : (
          <View
            pointerEvents="none"
            className="absolute right-0 bottom-0"
            style={{
              left: QUEUE_TEXT_INSET,
              height: StyleSheet.hairlineWidth,
              backgroundColor: line,
            }}
          />
        )}
      </View>
    )
  }

  return (
    <ShelfRoom>
      <FlatList
        {...row}
        horizontal
        data={columns}
        keyExtractor={(column) => column[0]!.id}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={inside}
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        getItemLayout={(_, index) => ({
          length: width,
          offset: inside.paddingLeft + index * step,
          index,
        })}
        initialNumToRender={3}
        windowSize={3}
        renderItem={({ item: column }) => (
          <View style={{ width }}>
            {column.map((item, index) =>
              rowOf(item, index === column.length - 1),
            )}
          </View>
        )}
      />
    </ShelfRoom>
  )
}
