// LOFI-FORK: the small picture of both players while a panel has the big one's place (see
// docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated"

import { RADIUS } from "@/apple-look/look"
import { PressableScale } from "@/podcasts/PressableScale"

/**
 * The big picture shrinks to this place (PlayerPicture.tsx), and this one takes over as it arrives.
 * With Reduce Motion one fades into the other. A tap brings the big one back.
 */
export function SmallPicture({
  height,
  shadow,
  progress,
  onPress,
  children,
}: {
  height: number
  /** Where it stands alone, over the words. */
  shadow?: string
  /** From the big picture (0) to an open panel (1). */
  progress: SharedValue<number>
  onPress: () => void
  children: ReactNode
}) {
  const reduceMotion = useReducedMotion()
  const arrive = useAnimatedStyle(() => {
    const open = progress.get()
    if (reduceMotion) return { opacity: open }
    return { opacity: open > 0.97 ? 1 : 0 }
  })
  return (
    <Animated.View style={arrive}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Show the picture"
        onPress={onPress}
        style={{ borderRadius: RADIUS.cover, boxShadow: shadow }}
      >
        <View
          style={{ height, borderRadius: RADIUS.cover, overflow: "hidden" }}
        >
          {children}
        </View>
      </PressableScale>
    </Animated.View>
  )
}
