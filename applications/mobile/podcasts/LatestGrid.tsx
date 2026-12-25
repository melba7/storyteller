// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Clock, CloudOff } from "lucide-react-native"
import { type ReactNode, useMemo, useState } from "react"
import { FlatList, RefreshControl, View } from "react-native"

import { SectionSwitch } from "@/apple-look/SectionSwitch"
import { SPACE } from "@/apple-look/look"
import { BelowFirstScreen } from "@/apple-look/useWhenSeen"
import { GRID_ROW_GAP, latestShelfTiles } from "@/modules/podcasts/latestShelf"
import { type Show } from "@/modules/podcasts/library"
import { chunkRows } from "@/modules/podcasts/pageFrame"
import { SEARCH_HREF, latestHref, pushOnce } from "@/modules/podcasts/routes"
import { minuteNow } from "@/modules/podcasts/sameProps"

import { EmptyState } from "./EmptyState"
import { LatestGridSkeleton } from "./LatestGridSkeleton"
import { LatestTile } from "./LatestTile"
import { ShelfHeading } from "./ShelfHeading"
import { useLatest } from "./useEpisodeLists"
import { useRefreshShows } from "./useRefreshShows"
import { useGridFrame } from "./useTiles"

/**
 * New's scroll view: the switch, "Latest Episodes >" over a grid of the newest episodes of the
 * followed shows (two beside each other on the closed phone, four on the open one), then `footer`,
 * the featured shows and the charts. Pulling down reads the feeds again and runs `onRefresh`.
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
  const grid = useGridFrame("shows")
  const latest = useLatest()
  const { refreshing, problem, refresh } = useRefreshShows()
  const now = minuteNow()
  const tiles = useMemo(
    () => latestShelfTiles(latest.data ?? [], shows, now),
    [latest.data, shows, now],
  )
  // The rows are laid out here, as one-column list items, so a fold or unfold changes the
  // columns without remounting the list (nothing is keyed on the width).
  const rows = useMemo(
    () => chunkRows(tiles, grid.columns),
    [tiles, grid.columns],
  )
  // True once the page is scrolled into the grid (0 is where the content's top passes under the
  // transparent bar). The place is kept only then: at the top, new episodes must show first,
  // and keeping the first row where it was would scroll them and the header out of view.
  const [scrolled, setScrolled] = useState(false)

  function again() {
    void refresh()
    onRefresh()
  }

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
      initialNumToRender={4}
      windowSize={5}
      contentContainerStyle={{ paddingBottom: SPACE.shelves }}
      ItemSeparatorComponent={() => <View style={{ height: GRID_ROW_GAP }} />}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={again} />
      }
      ListHeaderComponent={
        <View>
          <SectionSwitch current="podcasts" />
          <ShelfHeading
            first
            title="Latest Episodes"
            line={problem}
            alert
            onPress={() => pushOnce(router, latestHref(segments))}
          />
        </View>
      }
      ListEmptyComponent={
        latest.loading ? (
          <LatestGridSkeleton grid={grid} />
        ) : latest.error ? (
          <EmptyState
            icon={CloudOff}
            tone="error"
            title="Couldn't read the new episodes"
            body={latest.error}
            action={{ label: "Try Again", onPress: again }}
          />
        ) : (
          <EmptyState
            icon={Clock}
            title="No episodes yet"
            body="Follow a show and its newest episodes appear here."
            action={{
              label: "Find a Show",
              onPress: () => router.navigate(SEARCH_HREF),
            }}
          />
        )
      }
      ListFooterComponent={
        <BelowFirstScreen value={tiles.length > 0}>{footer}</BelowFirstScreen>
      }
      renderItem={({ item: row }) => (
        <View
          style={{
            flexDirection: "row",
            gap: grid.gap,
            paddingLeft: grid.left,
            paddingRight: grid.right,
          }}
        >
          {row.map((tile) => (
            <LatestTile key={tile.key} tile={tile} size={grid.cell} />
          ))}
        </View>
      )}
    />
  )
}
