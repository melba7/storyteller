// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Play } from "lucide-react-native"
import { useMemo } from "react"
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native"

import { HoldMenu } from "@/apple-look/HoldMenu"
import { useTone } from "@/apple-look/Tone"
import { BUTTON } from "@/apple-look/look"
import { pagesOfRows } from "@/modules/podcasts/homeLook"
import { type UpNextItem } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { episodeFromQueueItem } from "@/modules/podcasts/playback"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"
import { episodeHref, pushOnce } from "@/modules/podcasts/routes"

import { useEpisodeMenu } from "./EpisodeMenu"
import {
  QUEUE_TEXT_INSET,
  QueueRowContent,
  playQueued,
  storedEpisode,
} from "./QueueRow"
import { SFIcon } from "./SFIcon"
import { ShelfRoom } from "./ShelfRoom"
import { useEpisodesByIds } from "./hooks"
import { useQueueSpeed } from "./useListenSpeed"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"
import { moveToEnd } from "./useUpNext"

/** How many of the queue Home shows; its own page has all of it. */
const NEXT = 9
/** The disc of a row's play button. */
const DISC = 30

/**
 * One of the next episodes, in the queue's own look. A tap opens the episode with the queue beside
 * it, the button plays it now, and holding the row opens the one episode menu as on the queue's page.
 */
function NextRow({
  item,
  episode,
  speed,
  last,
}: {
  item: UpNextItem
  /** Undefined while it is read, null when the library no longer has it. */
  episode: StoredEpisode | null | undefined
  speed: number
  last: boolean
}) {
  const router = useRouter()
  const segments = useSegments()
  const { fontScale } = useWindowDimensions()
  const { ink, quiet, accent, pill, line } = useTone()
  const open = episode
    ? () => pushOnce(router, episodeHref(segments, item.id, "up-next"))
    : undefined
  const menu = useEpisodeMenu(episode ?? episodeFromQueueItem(item), null, {
    upNext: true,
    stored: episode !== null,
    here: { episode: open === undefined },
    from: "up-next",
  })

  function select(id: string) {
    if (id === "play") void playQueued(item)
    else if (id === "next" || id === "last") moveToEnd(item, id)
    else menu.select(id)
  }

  return (
    <HoldMenu
      row
      layout={menu.layout}
      onSelect={select}
      onOpen={open}
      style={{
        height: orderRowHeight(fontScale),
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      <Pressable
        className="flex-1 active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.showTitle}`}
        onPress={open ?? (() => void playQueued(item))}
      >
        <QueueRowContent
          item={item}
          episode={episode}
          speed={speed}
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
    </HoldMenu>
  )
}

/** The next episodes of Up Next as rows, three under each other and more to the side. */
export function QueueShelf({ queue }: { queue: readonly UpNextItem[] }) {
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<UpNextItem[]>>(step)
  const speedOf = useQueueSpeed()
  const next = useMemo(() => queue.slice(0, NEXT), [queue])
  const episodes = useEpisodesByIds(
    useMemo(() => next.map((item) => item.id), [next]),
  ).data
  const columns = pagesOfRows(next)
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
            {column.map((item, index) => (
              <NextRow
                key={item.id}
                item={item}
                episode={storedEpisode(episodes, item.id)}
                speed={speedOf(item)}
                last={index === column.length - 1}
              />
            ))}
          </View>
        )}
      />
    </ShelfRoom>
  )
}
