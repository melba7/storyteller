// LOFI-FORK: what stands under a publisher's shows (see docs/POLISH-DESIGN.md, FORK.md).
import { CloudOff, Podcast } from "lucide-react-native"
import { View } from "react-native"

import { GridRow } from "@/apple-look/GridRow"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { SPACE, coverRadius } from "@/apple-look/look"

import { EmptyState } from "./EmptyState"
import { SectionHeader } from "./SectionHeader"
import { useGridFrame, usePageFrame } from "./usePageFrame"

/** Two rows of covers that are still on their way. */
function Shapes({ heading }: { heading: string }) {
  const grid = useGridFrame("shows")
  return (
    <View accessible accessibilityLabel="Loading">
      <SectionHeader title={heading} />
      <SkeletonGroup>
        {[0, 1].map((row) => (
          <View key={row} style={{ paddingBottom: SPACE.gridRows }}>
            <GridRow grid={grid}>
              {Array.from({ length: grid.columns }, (_, column) => (
                <View key={column} className="gap-2.5">
                  <Skeleton
                    width={grid.cell}
                    height={grid.cell}
                    radius={coverRadius(grid.cell)}
                  />
                  <Skeleton width="70%" height={12} />
                </View>
              ))}
            </GridRow>
          </View>
        ))}
      </SkeletonGroup>
    </View>
  )
}

/** What stands under the shows that are there: shapes for the others, or why there are none. */
export function PublisherRest({
  waiting,
  error,
  nothing,
  onRetry,
}: {
  /** The heading of the shows that are still on their way. */
  waiting: string | null
  error: string | null
  nothing: boolean
  onRetry: () => void
}) {
  const { left, right } = usePageFrame()
  if (waiting !== null) return <Shapes heading={waiting} />
  if (error === null && !nothing) return null
  return (
    <View style={{ flexGrow: 1, paddingLeft: left, paddingRight: right }}>
      {error === null ? (
        <EmptyState
          icon={Podcast}
          title="No Shows Found"
          body="Apple’s directory has no shows by this publisher."
        />
      ) : (
        <EmptyState
          icon={CloudOff}
          tone="error"
          title="These Shows Couldn’t Be Loaded"
          body={error}
          action={{ label: "Try Again", onPress: onRetry }}
        />
      )}
    </View>
  )
}
