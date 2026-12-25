// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { PixelRatio, View } from "react-native"

import { useGroupClass } from "@/apple-look/GroupedList"
import { Skeleton, SkeletonGroup } from "@/apple-look/Skeleton"
import { useWindowFrame } from "@/apple-look/WindowFrame"
import {
  EPISODE_LIST_ROW,
  EPISODE_ROW,
  type SkeletonPlace,
  episodeListRowHeight,
  skeletonRowCount,
  skeletonSides,
} from "@/apple-look/skeletonSizes"

import { usePageFrame } from "./usePageFrame"

/**
 * A loading list, enough rows to fill the window. `episodes` draws rows the size of an
 * `EpisodeRow` with text (the words beside its picture, the pill under them), so the list does not
 * jump when the episodes arrive; else a row is one in an order: a cover and two bars. `place` says
 * what side padding the list around it already has; `card` draws the rows in a group of settings,
 * on a loading page under the bar like `belowBar`, and `group` in one of a `SettingsPage`, whose
 * column has its sides.
 */
export function RowsSkeleton({
  place = "belowBar",
  episodes = false,
  cover = EPISODE_ROW.square,
  height = EPISODE_ROW.height,
}: {
  place?: SkeletonPlace | "card" | "group"
  episodes?: boolean
  /** The cover of a row and the row's height, where they are not those of a row in an order. */
  cover?: number
  height?: number
}) {
  const frame = usePageFrame()
  const window = useWindowFrame()
  const rowHeight = episodes
    ? episodeListRowHeight(PixelRatio.getFontScale())
    : height
  const count = skeletonRowCount(window.height, rowHeight)
  const card = place === "card" || place === "group"
  const group = useGroupClass()
  // A block has the group's own colour, so in a group it takes a tint of the text's.
  const tint = card ? "bg-foreground/10" : ""
  const rows = Array.from({ length: count }, (_, index) =>
    episodes ? (
      <EpisodeRowShape key={index} height={rowHeight} />
    ) : (
      <View
        key={index}
        className="flex-row items-center"
        style={{ gap: EPISODE_ROW.gap, height: rowHeight }}
      >
        <Skeleton
          width={cover}
          height={cover}
          radius={EPISODE_ROW.radius}
          className={tint}
        />
        <View className="flex-1 gap-2">
          <Skeleton
            width="70%"
            height={EPISODE_ROW.barHeight}
            className={tint}
          />
          <Skeleton
            width="35%"
            height={EPISODE_ROW.barHeight}
            className={tint}
          />
        </View>
      </View>
    ),
  )
  return (
    <SkeletonGroup>
      <View
        style={skeletonSides(
          place === "card" ? "belowBar" : place === "group" ? "padded" : place,
          frame,
          window,
        )}
      >
        {card ? (
          // The box of `SettingsGroup`, under its gap from what is above.
          <View className={place === "group" ? "pt-7" : "pt-9"}>
            <View className={`${group} px-5 py-2`}>{rows}</View>
          </View>
        ) : (
          rows
        )}
      </View>
    </SkeletonGroup>
  )
}

/** The shape of one row with text, as tall as a real one. */
function EpisodeRowShape({ height }: { height: number }) {
  const { above, below, picture, pictureDown, radius, gap, pill } =
    EPISODE_LIST_ROW
  return (
    <View
      className="justify-between"
      style={{ height, paddingTop: above, paddingBottom: below }}
    >
      <View className="flex-row" style={{ gap }}>
        {/* The date, two lines of title and two of text. */}
        <View className="flex-1 gap-2 pt-1">
          <Skeleton width="30%" height={10} radius={5} />
          <Skeleton width="92%" height={15} />
          <Skeleton width="64%" height={15} />
          <Skeleton width="88%" height={13} />
        </View>
        <View style={{ marginTop: pictureDown }}>
          <Skeleton width={picture} height={picture} radius={radius} />
        </View>
      </View>
      <Skeleton
        width={pill.width}
        height={pill.height}
        radius={pill.height / 2}
      />
    </View>
  )
}
