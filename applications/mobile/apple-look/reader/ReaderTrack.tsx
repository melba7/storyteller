// LOFI-FORK: the track on the reader's bar (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect } from "react"
import { View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { MOVE } from "@/apple-look/look"

/** It lies inside the glass, on the straight part of the lower edge: the ends are half circles. */
export const TRACK_SIDES = 22
const HIGH = { rest: 2, touched: 4 } as const

/**
 * How far one is in the chapter, or in the whole book, where nothing moves it (MiniPlayer.tsx). It
 * lets every finger through to the bar, which is what one drags. It is a slider of its own for
 * VoiceOver.
 */
export function ReaderTrack({
  share,
  down,
  spoken,
  onStep,
}: {
  share: number
  down: boolean
  spoken: string
  onStep?: ((on: boolean) => void) | undefined
}) {
  const reduceMotion = useReducedMotion()
  const grow = useSharedValue(0)
  useEffect(() => {
    grow.set(
      withTiming(down ? 1 : 0, { duration: reduceMotion ? 0 : MOVE.quick }),
    )
  }, [down, reduceMotion, grow])
  const bar = useAnimatedStyle(() => ({
    height: HIGH.rest + (HIGH.touched - HIGH.rest) * grow.get(),
  }))
  return (
    <View
      className="absolute bottom-0 h-1.5 justify-center"
      style={{ left: TRACK_SIDES, right: TRACK_SIDES }}
      pointerEvents="none"
      accessible
      accessibilityLabel={onStep ? "Place in the chapter" : "Place in the book"}
      accessibilityRole={onStep ? "adjustable" : "progressbar"}
      accessibilityValue={{ text: spoken }}
      {...(onStep
        ? {
            accessibilityActions: [
              { name: "increment" },
              { name: "decrement" },
            ],
            onAccessibilityAction: ({ nativeEvent }) =>
              onStep(nativeEvent.actionName === "increment"),
          }
        : {})}
    >
      <Animated.View
        className="bg-foreground/20 overflow-hidden rounded-full"
        style={bar}
      >
        <View
          className={`h-full rounded-full ${down ? "bg-foreground" : "bg-foreground/60"}`}
          style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }}
        />
      </Animated.View>
    </View>
  )
}
