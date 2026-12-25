// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { CloudOff, ListX } from "lucide-react-native"
import { type ReactElement, useMemo } from "react"
import { FlatList, View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { PageTitle } from "@/apple-look/PageTitle"
import { SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { SPACE } from "@/apple-look/look"
import { rowGrid } from "@/modules/podcasts/chartRows"
import { chunkRows } from "@/modules/podcasts/pageFrame"

import { EmptyState } from "./EmptyState"
import { InTheRoom, useFreeHeight } from "./ListState"
import { ScreenBar } from "./ScreenBar"
import { useHeldPlace } from "./useHeldPlace"
import { useGridFrame } from "./usePageFrame"

/**
 * A whole chart as rows, all of them `height` high: one column, or two on the open iPhone Duo,
 * which are in line with the grids of covers. While it loads the rows' shapes stand in their
 * places, and an empty or missing chart says so in the middle of the page.
 */
export function ChartList<T>({
  title,
  items,
  keyOf,
  height,
  renderRow,
  shape,
  problem,
  onRetry,
}: {
  title: string
  /** Undefined while they load. */
  items: readonly T[] | undefined
  keyOf: (item: T) => string
  height: number
  renderRow: (row: {
    item: T
    index: number
    width: number
    last: boolean
  }) => ReactElement
  /** One row while the chart loads. */
  shape: ReactElement
  /** What went wrong, when there is nothing to show because of it. */
  problem: string | null
  onRetry: () => void
}) {
  const grid = rowGrid(useGridFrame("shows"))
  const screen = useWindowFrame().height
  const { columns, cell } = grid
  const rows = useMemo(() => chunkRows(items ?? [], columns), [items, columns])
  const held = useHeldPlace()
  const room = useFreeHeight()
  return (
    <>
      <FlatList
        {...held}
        className="bg-background flex-1"
        data={rows}
        keyExtractor={(row) => keyOf(row[0]!)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          minHeight: room,
          paddingBottom: SPACE.shelves,
        }}
        getItemLayout={(_, index) => ({
          length: height,
          offset: index * height,
          index,
        })}
        ListHeaderComponent={<PageTitle>{title}</PageTitle>}
        initialNumToRender={Math.ceil(screen / height)}
        windowSize={7}
        ListEmptyComponent={
          items === undefined && problem === null ? (
            <SkeletonGroup>
              {Array.from({ length: Math.floor(screen / height) }, (_, row) => (
                <GridRow key={row} grid={grid}>
                  {Array.from({ length: columns }, (_, column) => (
                    <View key={column}>{shape}</View>
                  ))}
                </GridRow>
              ))}
            </SkeletonGroup>
          ) : (
            <InTheRoom>
              {problem === null ? (
                <EmptyState
                  icon={ListX}
                  title="Nothing Here Yet"
                  body="This chart is empty right now."
                />
              ) : (
                <EmptyState
                  icon={CloudOff}
                  tone="error"
                  title="This Chart Couldn't Be Loaded"
                  body={problem}
                  action={{ label: "Try Again", onPress: onRetry }}
                />
              )}
            </InTheRoom>
          )
        }
        renderItem={({ item: row, index }) => (
          <GridRow grid={grid}>
            {row.map((item, column) => (
              <View key={keyOf(item)}>
                {renderRow({
                  item,
                  index: index * columns + column,
                  width: cell,
                  last: index === rows.length - 1,
                })}
              </View>
            ))}
          </GridRow>
        )}
      />
      <ScreenBar large title={title} />
    </>
  )
}
