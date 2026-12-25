// LOFI-FORK: the sign of what plays in a list of the player (see FORK.md).
import { useEffect } from "react"
import { View } from "react-native"
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"

import { usePlayerColors } from "./PlayerGround"

const HEIGHT = 12
/** How far each one goes down, in how many milliseconds, and how high it is when they stand still. */
const BARS = [
  { low: 0.3, time: 380, still: 0.6 },
  { low: 0.45, time: 520, still: 1 },
] as const

/** Two small bars. They move while there is sound, and stand still with Reduce Motion. */
export function PlayingBars({ moving }: { moving: boolean }) {
  const moves = !useReducedMotion() && moving
  return (
    <View
      className="flex-row items-end gap-[3px]"
      // The row says that it plays.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {BARS.map((bar) => (
        <Bar key={bar.time} {...bar} moves={moves} />
      ))}
    </View>
  )
}

function Bar({
  low,
  time,
  still,
  moves,
}: (typeof BARS)[number] & { moves: boolean }) {
  const { ink } = usePlayerColors()
  const height = useSharedValue<number>(still)
  useEffect(() => {
    if (!moves) {
      height.set(withTiming(still, { duration: time }))
      return undefined
    }
    height.set(1)
    height.set(
      withRepeat(
        withTiming(low, {
          duration: time,
          easing: Easing.inOut(Easing.quad),
        }),
        -1,
        true,
      ),
    )
    return () => cancelAnimation(height)
  }, [height, low, time, still, moves])
  const look = useAnimatedStyle(() => ({
    transform: [{ scaleY: height.get() }],
  }))
  return (
    <Animated.View
      className="rounded-full"
      style={[
        {
          width: 3,
          height: HEIGHT,
          backgroundColor: ink,
          transformOrigin: "bottom",
        },
        look,
      ]}
    />
  )
}
