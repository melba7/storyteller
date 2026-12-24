// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { useEffect } from "react"
import {
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"

/** A spring that settles without a bounce. */
const SPRING = { duration: 350, dampingRatio: 1 }
/** With Reduce Motion nothing moves, but the two still cross-fade. */
const FADE = { duration: 200, reduceMotion: ReduceMotion.Never }

/**
 * How far the player is from its artwork (0) to an open panel with its small header (1). The
 * artwork, the header's thumbnail and the title under the artwork all follow this one value.
 */
export function usePanelMorph(open: boolean) {
  const reduceMotion = useReducedMotion()
  const progress = useSharedValue(open ? 1 : 0)
  useEffect(() => {
    const to = open ? 1 : 0
    progress.set(reduceMotion ? withTiming(to, FADE) : withSpring(to, SPRING))
  }, [open, reduceMotion, progress])
  return progress
}
