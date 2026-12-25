// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useRouter, useSegments } from "expo-router"
import { Clock, CloudOff } from "lucide-react-native"
import { type ReactNode, useMemo } from "react"
import { FlatList, RefreshControl, View } from "react-native"

import { AfterStart } from "@/apple-look/AfterStart"
import { GridRow } from "@/apple-look/GridRow"
import { PageTitle } from "@/apple-look/PageTitle"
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
import { InTheRoom } from "./ListState"
import { SectionHeader } from "./SectionHeader"
import { useLatest } from "./useEpisodeLists"
import { useHeldPlace } from "./useHeldPlace"
import { useGridFrame } from "./usePageFrame"
import { useRefreshShows } from "./useRefreshShows"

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
  const held = useHeldPlace()
  // The page behind the heading has no more than the grid, so then the heading leads nowhere.
  const nothing = rows.length === 0 && !latest.loading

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
      {...held}
      // The first screen has three rows on the upright open phone and two on the others.
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: SPACE.shelves }}
      ItemSeparatorComponent={() => <View style={{ height: GRID_ROW_GAP }} />}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={again} />
      }
      ListHeaderComponent={
        <View>
          <PageTitle account>New</PageTitle>
          <SectionSwitch current="podcasts" />
          <SectionHeader
            first
            title="Latest Episodes"
            line={problem ?? undefined}
            {...(nothing
              ? {}
              : { onPress: () => pushOnce(router, latestHref(segments)) })}
          />
        </View>
      }
      ListEmptyComponent={
        latest.loading ? (
          <LatestGridSkeleton grid={grid} />
        ) : (
          <InTheRoom>
            {latest.error ? (
              <EmptyState
                icon={CloudOff}
                tone="error"
                title="The Latest Episodes Couldn’t Be Read"
                body={latest.error}
                action={{ label: "Try Again", onPress: again }}
              />
            ) : (
              <EmptyState
                icon={Clock}
                title="No Episodes Yet"
                body="Follow a show and its newest episodes appear here."
                action={{
                  label: "Find a Show",
                  onPress: () => router.navigate(SEARCH_HREF),
                }}
              />
            )}
          </InTheRoom>
        )
      }
      ListFooterComponent={
        <BelowFirstScreen value={tiles.length > 0}>
          <AfterStart>{footer}</AfterStart>
        </BelowFirstScreen>
      }
      renderItem={({ item: row }) => (
        <GridRow grid={grid}>
          {row.map((tile) => (
            <LatestTile key={tile.key} tile={tile} size={grid.cell} />
          ))}
        </GridRow>
      )}
    />
  )
}
