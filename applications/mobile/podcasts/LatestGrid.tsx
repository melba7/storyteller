// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Clock } from "lucide-react-native"
import { type ReactNode, useMemo } from "react"
import { FlatList, RefreshControl, View } from "react-native"

import { Text } from "@/components/ui/text"
import { capsuleLook } from "@/modules/podcasts/episodeRowLook"
import { SHELF_GAP, SHELF_MAX_TEXT_SCALE } from "@/modules/podcasts/homeLook"
import {
  GRID_ROW_GAP,
  type LatestTile,
  gridColumns,
  gridTileSize,
  latestShelfTiles,
  tilePreview,
} from "@/modules/podcasts/latestShelf"
import { type Show } from "@/modules/podcasts/library"
import { SEARCH_HREF, episodeHref, latestHref } from "@/modules/podcasts/routes"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { EpisodePeek } from "./EpisodePeek"
import { PlayButton } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { SectionHeader } from "./SectionHeader"
import { useLatest } from "./useEpisodeLists"
import { usePageFrame } from "./usePageFrame"
import { useRefreshShows } from "./useRefreshShows"

function Tile({ tile, size }: { tile: LatestTile; size: number }) {
  const router = useRouter()
  const segments = useSegments()
  const { episode, show, played } = tile
  const preview = tilePreview(episode, show, Date.now())
  return (
    <View style={{ width: size }}>
      <EpisodePeek
        episode={episode}
        show={show}
        imageUrl={tile.imageUrl}
        preview={preview}
      >
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={[tile.title, tile.showTitle, tile.eyebrow]
            .filter((part) => part !== "")
            .join(", ")}
          onPress={() => router.push(episodeHref(segments, tile.episodeId))}
        >
          <View style={{ opacity: played ? 0.6 : 1 }}>
            <Artwork
              uri={tile.imageUrl}
              size={size}
              className="rounded-[10px]"
            />
          </View>
          {tile.eyebrow ? (
            <Text
              maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
              className="text-muted-foreground mt-2 text-[11px] font-semibold uppercase"
              numberOfLines={1}
            >
              {tile.eyebrow}
            </Text>
          ) : null}
          <Text
            maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
            className={`text-[15px] leading-5 font-semibold ${played ? "text-muted-foreground" : ""}`}
            numberOfLines={3}
          >
            {tile.title}
          </Text>
          {tile.showTitle ? (
            <Text
              maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
              className="text-muted-foreground text-[13px] leading-[18px]"
              numberOfLines={1}
            >
              {tile.showTitle}
            </Text>
          ) : null}
        </PressableScale>
      </EpisodePeek>
      <View
        className="bg-background/85 absolute rounded-full"
        style={{ right: 3, top: size - 3 - 42 }}
      >
        <PlayButton
          episode={episode}
          show={show}
          size={32}
          ring={capsuleLook(episode).progress}
        />
      </View>
    </View>
  )
}

/**
 * The New tab's scroll view: "Latest Episodes >" over a grid of the newest episodes of the
 * followed shows (artwork, age and length, title, show), then `footer`, the discovery
 * shelves. Holding a tile peeks at the episode. Pulling down reads the feeds again and runs
 * `onRefresh` (the chart retries).
 */
export function LatestGrid({
  shows,
  onRefresh,
  footer,
}: {
  shows: readonly Show[]
  onRefresh: () => void
  footer: ReactNode
}) {
  const router = useRouter()
  const segments = useSegments()
  const frame = usePageFrame()
  const latest = useLatest()
  const refresh = useRefreshShows()
  const columns = gridColumns(frame.width)
  const size = gridTileSize(frame.width, columns)
  const tiles = useMemo(
    () => latestShelfTiles(latest.data ?? [], shows, Date.now()),
    [latest.data, shows],
  )
  return (
    <FlatList
      key={columns}
      className="bg-background flex-1"
      data={tiles}
      numColumns={columns}
      keyExtractor={(tile) => tile.key}
      contentInsetAdjustmentBehavior="automatic"
      initialNumToRender={6}
      windowSize={5}
      contentContainerStyle={{ paddingBottom: 24 }}
      columnWrapperStyle={{
        gap: SHELF_GAP,
        paddingLeft: frame.left,
        paddingRight: frame.right,
      }}
      ItemSeparatorComponent={() => <View style={{ height: GRID_ROW_GAP }} />}
      refreshControl={
        <RefreshControl
          refreshing={refresh.refreshing}
          onRefresh={() => {
            void refresh.refresh()
            onRefresh()
          }}
        />
      }
      ListHeaderComponent={
        <View className="pt-2">
          <SectionHeader
            title="Latest Episodes"
            onPress={() => router.push(latestHref(segments))}
          />
          {refresh.problem ? (
            <Text className="text-destructive px-safe-or-4 pb-2 text-sm">
              {refresh.problem}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        latest.loading ? (
          <View />
        ) : (
          <EmptyState
            icon={Clock}
            title="No episodes yet"
            body="Follow a show and its newest episodes appear here."
            action={{
              label: "Find a show",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        )
      }
      ListFooterComponent={<View className="pt-1">{footer}</View>}
      renderItem={({ item }) => <Tile tile={item} size={size} />}
    />
  )
}
