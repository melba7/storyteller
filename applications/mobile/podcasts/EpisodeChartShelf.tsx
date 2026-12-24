// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { FlatList, View } from "react-native"

import {
  EPISODE_COVER,
  EPISODE_ROWS,
  EPISODE_ROW_HEIGHT,
  EPISODE_SHELF_HEIGHT,
  SHELF_GAP,
  episodeColumnWidth,
  pagesOfRows,
} from "@/modules/podcasts/homeLook"
import { type ChartEpisode } from "@/modules/podcasts/topEpisodes"

import { ShelfRoom } from "./ShelfRoom"
import { TrendingEpisodeRow } from "./TrendingEpisodeRow"
import { usePageFrame, useShelfFrame } from "./usePageFrame"
import { useRestingCard } from "./useRestingCard"

/**
 * Apple's episode chart ("Trending Episodes") as pages of three rows side by side, each page a
 * little narrower than the window so the next one peeks in, as Apple Podcasts draws it. Each
 * row is a `TrendingEpisodeRow`. A horizontal list, so only the pages near the screen are drawn.
 */
export function EpisodeChartShelf({
  episodes,
}: {
  episodes: readonly ChartEpisode[]
}) {
  const { width: room, inside } = useShelfFrame()
  const width = episodeColumnWidth(room)
  const row = useRestingCard<FlatList<ChartEpisode[]>>(width + SHELF_GAP)
  const pages = pagesOfRows(episodes)
  // One clock for the whole shelf, so "20h ago" does not differ between rows.
  const now = Date.now()
  return (
    <ShelfRoom>
      <FlatList
        {...row}
        horizontal
        data={pages}
        keyExtractor={(page) => page[0]!.episodeId}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToAlignment="start"
        contentContainerStyle={inside}
        ItemSeparatorComponent={() => <View style={{ width: SHELF_GAP }} />}
        getItemLayout={(_, index) => ({
          length: width,
          offset: inside.paddingLeft + index * (width + SHELF_GAP),
          index,
        })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        renderItem={({ item: page }) => (
          <View style={{ width, height: EPISODE_SHELF_HEIGHT }}>
            {page.map((episode, index) => (
              <TrendingEpisodeRow
                key={episode.episodeId}
                episode={episode}
                now={now}
                last={index === page.length - 1}
              />
            ))}
          </View>
        )}
      />
    </ShelfRoom>
  )
}

/** The loading shelf: grey rows of the real shelf's exact height. Hidden from VoiceOver. */
export function EpisodeShelfSkeleton() {
  const frame = usePageFrame()
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: EPISODE_SHELF_HEIGHT,
        width: episodeColumnWidth(frame.width) + frame.left,
        overflow: "hidden",
        paddingLeft: frame.left,
      }}
    >
      {Array.from({ length: EPISODE_ROWS }, (_, i) => (
        <View
          key={i}
          style={{
            height: EPISODE_ROW_HEIGHT,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <View
            className="bg-secondary rounded-[8px]"
            style={{ width: EPISODE_COVER, height: EPISODE_COVER }}
          />
          <View style={{ flex: 1, gap: 8 }}>
            <View className="bg-secondary h-4 w-4/5 rounded-full" />
            <View className="bg-secondary h-4 w-3/5 rounded-full" />
          </View>
        </View>
      ))}
    </View>
  )
}
