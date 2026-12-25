// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { getHinge } from "expo-hinge"
import { useVerticalBarEdgeIOS } from "expo-status-bar"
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
