// LOFI-FORK: content that was waited for fades in (see FORK.md).
import { type ReactNode } from "react"
import Animated, { FadeIn } from "react-native-reanimated"

/**
 * Fades its children in as they first show, so nothing pops in where grey shapes stood or where
 * nothing was. Put it around a whole shelf or message, never around each row of a long list.
 * With Reduce Motion on, Reanimated skips the fade by itself.
 */
export function Arrive({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(200)}>{children}</Animated.View>
  )
}
