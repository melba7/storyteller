// LOFI-FORK: closes a page over the whole glass by pulling it down (see FORK.md).
import { type ReactNode } from "react"
import { useWindowDimensions } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"

import { pullGesture } from "./pullGesture"

/** The page's corners once it moves, about those of the glass. */
const CORNER = 44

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
  const from = useSharedValue(0)
  const pan = pullGesture({ pulled, from, height, onClose })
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
