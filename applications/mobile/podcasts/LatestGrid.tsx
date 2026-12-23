// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Clock, CloudOff } from "lucide-react-native"
import { type ReactNode, useMemo, useState } from "react"
import { FlatList, RefreshControl, StyleSheet, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { BelowFirstScreen } from "@/apple-look/useWhenSeen"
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
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { SEARCH_HREF, latestHref, pushOnce } from "@/modules/podcasts/routes"
import { minuteNow } from "@/modules/podcasts/sameProps"

import { Artwork } from "./Artwork"
import { EmptyState } from "./EmptyState"
import { EpisodePeek } from "./EpisodePeek"
import { LatestGridSkeleton } from "./LatestGridSkeleton"
import { PlayButton } from "./PlayButton"
import { PressableScale } from "./PressableScale"
import { SectionHeader } from "./SectionHeader"
import { useLatest } from "./useEpisodeLists"
import { usePageFrame } from "./usePageFrame"
import { useRefreshShows } from "./useRefreshShows"

/** How far the play button's disc sits from the artwork's edges, clear of its round corner. */
const PLAY_INSET = 6

/** One grid tile. The peek's Link opens the episode on a tap, so the tile has no onPress of its own. */
function Tile({ tile, size }: { tile: LatestTile; size: number }) {
  const { episode, show, played } = tile
  // Stripping the notes' HTML is slow, so it is done once per episode, not on every draw.
  // To the minute, so the date words still count on when the same rows are read again.
  const now = minuteNow()
  const preview = useMemo(
    () => tilePreview(episode, show, now),
    [episode, show, now],
  )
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
              className="text-muted-foreground mt-2 text-[12px] leading-4 font-semibold"
              numberOfLines={1}
            >
              {tile.eyebrow}
            </Text>
          ) : null}
          <Text
            maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
            className={`text-[15px] leading-5 font-semibold ${tile.eyebrow ? "mt-0.5" : "mt-2"} ${played ? "text-muted-foreground" : ""}`}
            numberOfLines={3}
          >
            {tile.title}
          </Text>
          {tile.showTitle ? (
            <Text
              maxFontSizeMultiplier={SHELF_MAX_TEXT_SCALE}
              className="text-muted-foreground mt-0.5 text-[13px] leading-[18px]"
              numberOfLines={1}
            >
              {tile.showTitle}
            </Text>
          ) : null}
        </PressableScale>
      </EpisodePeek>
      {/* The play button sits in the artwork's lower right corner, on a disc of the page's
          colour so it reads on any cover. The box around it lets touches through to the tile. */}
      <View
        pointerEvents="box-none"
        className="absolute top-0 left-0 items-end justify-end"
        style={{ width: size, height: size, padding: PLAY_INSET }}
      >
        <View className="bg-background/90 rounded-full">
          <PlayButton
            episode={episode}
            show={show}
            size={32}
            ring={capsuleLook(episode).progress}
          />
        </View>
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
  const now = minuteNow()
  const tiles = useMemo(
    () => latestShelfTiles(latest.data ?? [], shows, now),
    [latest.data, shows, now],
  )
  // The rows are laid out here, as one-column list items, so a fold or unfold changes the
  // columns without remounting the list (nothing is keyed on the width).
  const rows = useMemo(() => chunkRows(tiles, columns), [tiles, columns])
  // True once the page is scrolled into the grid (0 is where the content's top passes under the
  // transparent bar). The place is kept only then: at the top, new episodes must show first,
  // and keeping the first row where it was would scroll them and the header out of view.
  const [scrolled, setScrolled] = useState(false)
  return (
    <FlatList
      className="bg-background flex-1"
      data={rows}
      keyExtractor={(row) => row[0]!.key}
      contentInsetAdjustmentBehavior="automatic"
      // New rows that arrive above the place Mo has scrolled to push it down; keep it.
      maintainVisibleContentPosition={
        scrolled ? { minIndexForVisible: 0 } : undefined
      }
      onScroll={(event) => {
        const down = event.nativeEvent.contentOffset.y > 0
        if (down !== scrolled) setScrolled(down)
      }}
      scrollEventThrottle={100}
      initialNumToRender={6}
      windowSize={5}
      contentContainerStyle={{ paddingBottom: 24 }}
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
        <View>
          {/* The same switch as on Home, so New looks like the rest of the app. */}
          <SectionSwitch current="podcasts" />
          <SectionHeader
            title="Latest Episodes"
            onPress={() => pushOnce(router, latestHref(segments))}
          />
          {refresh.problem ? (
            <View
              className="bg-destructive/10 mb-3 rounded-xl p-3"
              style={{ marginLeft: frame.left, marginRight: frame.right }}
            >
              <Text
                className="text-destructive text-sm"
                accessibilityRole="alert"
              >
                {refresh.problem}
              </Text>
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        latest.loading ? (
          <LatestGridSkeleton
            columns={columns}
            size={size}
            left={frame.left}
            right={frame.right}
          />
        ) : latest.error ? (
          <View className="px-safe-or-4 plus:px-safe-or-5">
            <EmptyState
              icon={CloudOff}
              tone="error"
              title="Couldn't read the new episodes"
              body={latest.error}
              action={{
                label: "Try again",
                onPress: () => {
                  void refresh.refresh()
                  onRefresh()
                },
              }}
            />
          </View>
        ) : (
          <View className="px-safe-or-4 plus:px-safe-or-5">
            <EmptyState
              icon={Clock}
              title="No episodes yet"
              body="Follow a show and its newest episodes appear here."
              action={{
                label: "Find a show",
                onPress: () => router.navigate(SEARCH_HREF),
              }}
            />
          </View>
        )
      }
      ListFooterComponent={
        <View>
          {tiles.length > 0 ? (
            // A hairline closes the grid, so the discovery shelves read as a new part.
            <View
              className="bg-border mt-7"
              style={{
                height: StyleSheet.hairlineWidth,
                marginLeft: frame.left,
                marginRight: frame.right,
              }}
            />
          ) : null}
          <BelowFirstScreen value={tiles.length > 0}>{footer}</BelowFirstScreen>
        </View>
      }
      renderItem={({ item: row }) => (
        <View
          style={{
            flexDirection: "row",
            gap: SHELF_GAP,
            paddingLeft: frame.left,
            paddingRight: frame.right,
          }}
        >
          {row.map((tile) => (
            <Tile key={tile.key} tile={tile} size={size} />
          ))}
        </View>
      )}
    />
  )
}
