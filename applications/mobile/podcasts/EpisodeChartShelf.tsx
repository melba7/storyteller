// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FlatList, View } from "react-native"

import { SkeletonGroup } from "@/apple-look/Skeleton"
import { EPISODE_ROWS, pagesOfRows } from "@/modules/podcasts/homeLook"
import { minuteNow } from "@/modules/podcasts/sameProps"
import { type ChartEpisode } from "@/modules/podcasts/topEpisodes"

import { ResultShape, useResultHeight } from "./ResultRow"
import { ShelfRoom } from "./ShelfRoom"
import { TrendingEpisodeRow } from "./TrendingEpisodeRow"
import { useShelfFrame, useShelfTile } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

/**
 * Apple's episode chart ("Trending Episodes") as columns of three rows side by side, two covers of
 * the shelves above wide. A horizontal list, so only the columns near the screen are drawn.
 */
export function EpisodeChartShelf({
  episodes,
}: {
  episodes: readonly ChartEpisode[]
}) {
  const { inside } = useShelfFrame()
  const { width, gap, step } = useShelfTile("row")
  const row = useRestingCard<FlatList<ChartEpisode[]>>(step)
  const columns = pagesOfRows(episodes)
  // One clock for the whole shelf, so "20h ago" does not differ between rows.
  const now = minuteNow()
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        horizontal
        data={columns}
        keyExtractor={(column) => column[0]!.episodeId}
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
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        renderItem={({ item: column }) => (
          <View style={{ width }}>
            {column.map((episode, index) => (
              <TrendingEpisodeRow
                key={episode.episodeId}
                episode={episode}
                now={now}
                last={index === column.length - 1}
              />
            ))}
          </View>
        )}
      />
    </ShelfRoom>
  )
}

/** The room of that shelf while it is not drawn yet. */
export function EpisodeShelfRoom() {
  return <View style={{ height: EPISODE_ROWS * useResultHeight() }} />
}

/** The shelf while it loads: rows of the real ones' size. */
export function EpisodeShelfSkeleton() {
  const { inside } = useShelfFrame()
  const { width, gap } = useShelfTile("row")
  const height = useResultHeight()
  return (
    <SkeletonGroup>
      <ShelfRoom>
        <View
          className="flex-row overflow-hidden"
          style={{ height: EPISODE_ROWS * height, ...inside, gap }}
        >
          {[0, 1, 2].map((column) => (
            <View key={column} style={{ width }}>
              {Array.from({ length: EPISODE_ROWS }, (_, row) => (
                <ResultShape key={row} end={false} />
              ))}
            </View>
          ))}
        </View>
      </ShelfRoom>
    </SkeletonGroup>
  )
}
