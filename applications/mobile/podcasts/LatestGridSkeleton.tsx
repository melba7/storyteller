// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { View } from "react-native"

import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { artworkCorner } from "@/apple-look/skeletonSizes"
import { SHELF_GAP } from "@/modules/podcasts/homeLook"
import { GRID_ROW_GAP } from "@/modules/podcasts/latestShelf"

/**
 * New's "Latest Episodes" grid while it loads: two rows of tiles the grid's size, each a
 * square and two lines of words. Without it the heading stood over nothing. VoiceOver does not
 * see it.
 */
export function LatestGridSkeleton({
  columns,
  size,
  left,
  right,
}: {
  columns: number
  size: number
  left: number
  right: number
}) {
  return (
    <SkeletonGroup>
      <View style={{ gap: GRID_ROW_GAP }}>
        {[0, 1].map((row) => (
          <View
            key={row}
            style={{
              flexDirection: "row",
              gap: SHELF_GAP,
              paddingLeft: left,
              paddingRight: right,
            }}
          >
            {Array.from({ length: columns }, (_, index) => (
              <View key={index} style={{ width: size, gap: 6 }}>
                <Skeleton
                  width={size}
                  height={size}
                  radius={artworkCorner(size)}
                />
                <Skeleton width="40%" height={10} radius={5} />
                <Skeleton width="85%" height={13} radius={6} />
                <Skeleton width="60%" height={11} radius={5} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
