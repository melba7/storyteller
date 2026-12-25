// LOFI-FORK: closes a page over the whole glass by pulling it down (see FORK.md).
import { type ReactNode } from "react"
import { useWindowDimensions } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"

/** Pulled this far, or flung this fast, it goes. */
const FAR = 150
const FAST = 900
/** The page's corners once it moves, about those of the glass. */
const CORNER = 44
const BACK = { duration: 280, dampingRatio: 1 } as const

/**
 * iOS gives a pull to close only to sheets, and on the open iPhone Duo a sheet is a card in the
 * middle. A player fills the glass, so it brings its own: the page follows the finger, shows the
 * one below, and goes or springs back. A list inside keeps its scrolling, and the track and the
 * volume their sideways moves.
 */
export function PullDown({
  onClose,
  children,
}: {
  onClose: () => void
  children: ReactNode
}) {
  const { height } = useWindowDimensions()
  const pulled = useSharedValue(0)
  const pan = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetY(14)
    .failOffsetY(-14)
    .failOffsetX([-18, 18])
    .onUpdate((event) => {
      "worklet"
      pulled.set(Math.max(0, event.translationY))
    })
    .onEnd((event) => {
      "worklet"
      const goes =
        event.translationY > FAR ||
        (event.translationY > 24 && event.velocityY > FAST)
      if (goes) {
        pulled.set(withTiming(height, { duration: 260 }))
        scheduleOnRN(onClose)
      } else {
        pulled.set(withSpring(0, BACK))
      }
    })
    .onFinalize((_event, success) => {
      "worklet"
      if (!success) pulled.set(withSpring(0, BACK))
    })
  const style = useAnimatedStyle(() => {
    const down = pulled.get()
    return {
      borderRadius: Math.min(CORNER, down),
      transform: [{ translateY: down }],
    }
  })
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          { flex: 1, overflow: "hidden", borderCurve: "continuous" },
          style,
        ]}
        // VoiceOver's two-finger scrub closes it too.
        onAccessibilityEscape={onClose}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  )
}
