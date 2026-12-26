// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { getHinge } from "expo-hinge"
import { useHeaderHeight } from "expo-router/react-navigation"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useState } from "react"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"

import { useTone } from "@/apple-look/Tone"
import { MOVE } from "@/apple-look/look"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import { melt, rgbOf } from "@/modules/podcasts/showPage"

/** So far under the bar the shade ends. */
const UNDER_BAR = 18

/**
 * On the open iPhone Duo held upright the clock and the bar's buttons stand over the page, and
 * iOS's own shade is off there, because on the closed one it would lie over the picture
 * (`useClearTop`). So once the page was scrolled its own colour gets solid towards the top. Put it
 * after the list, with `shown` while the list is away from its top.
 */
export function TopShade({
  page,
  shown,
  barHeight,
}: {
  /** The colour of what lies under the bar now, or null for the page's own. */
  page: string | null
  shown: boolean
  barHeight: number
}) {
  const tone = useTone()
  const atSide = useWhenSeen(useVerticalBarEdgeIOS()) !== null
  if (!shown || atSide || getHinge() === null) return null
  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeIn.duration(MOVE.quick)}
      exiting={FadeOut.duration(MOVE.quick)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: barHeight + UNDER_BAR,
        backgroundImage: `linear-gradient(0deg, ${melt(rgbOf(page ?? tone.page))})`,
      }}
    />
  )
}

/**
 * The same shade for a page that has one colour from its top on, a list with a title. It is always
 * there: over its own colour it cannot be seen, so nothing has to follow the scrolling. Its height
 * is the bar's without the large title.
 */
export function PageTopShade() {
  const height = useHeaderHeight()
  const [least, setLeast] = useState(height)
  if (height < least) setLeast(height)
  return <TopShade page={null} shown barHeight={Math.min(height, least)} />
}
