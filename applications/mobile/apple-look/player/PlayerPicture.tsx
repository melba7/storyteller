// LOFI-FORK: the big picture of both players (see docs/POLISH-DESIGN.md, FORK.md).
import { type ReactNode, useEffect } from "react"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"

import { COVER_SHADOW, MOVE, RADIUS } from "@/apple-look/look"

import { PAUSED, type PlayerPlan } from "./playerPlan"

/** Settles without a bounce, and can be turned round at any moment. */
const SPRING = { duration: MOVE.panel, dampingRatio: 1 } as const

/**
 * The picture stands in the middle of its place, and is smaller while nothing plays. As a panel
 * opens (`progress` from 0 to 1) it shrinks into the place of the small one, in the panel's head or
 * over the words. It is drawn once, in its full size, and only moved and scaled. With Reduce Motion
 * it keeps its size and only fades.
 */
export function PlayerPicture({
  place,
  small,
  over,
  playing,
  progress,
  children,
}: {
  place: NonNullable<PlayerPlan["picture"]>
  /** The top left corner of the small picture, and its height. */
  small: { left: number; top: number; height: number }
  /** On its way there it passes over the words, and they do not lie on it. */
  over: boolean
  playing: boolean
  progress: SharedValue<number>
  children: ReactNode
}) {
  const reduceMotion = useReducedMotion()
  const grown = useSharedValue(playing ? 1 : 0)
  useEffect(() => {
    grown.set(withSpring(playing ? 1 : 0, SPRING))
  }, [playing, grown])

  const { x, y, width, height } = place
  const scale = small.height / height
  const toX = small.left + (width * scale) / 2 - x
  const toY = small.top + small.height / 2 - y
  const move = useAnimatedStyle(() => {
    const open = progress.get()
    if (reduceMotion) return { opacity: 1 - open, transform: [] }
    const rest = PAUSED + (1 - PAUSED) * grown.get()
    return {
      // The small copy has taken over by then.
      opacity: open > 0.98 ? 0 : 1,
      transform: [
        { translateX: toX * open },
        { translateY: toY * open },
        { scale: rest + (scale - rest) * open },
      ],
    }
  })
  const corner = useAnimatedStyle(() => {
    const open = progress.get()
    if (reduceMotion) return { borderRadius: RADIUS.picture }
    const rest = PAUSED + (1 - PAUSED) * grown.get()
    // It is drawn before the scale, so it is made as much bigger.
    return {
      borderRadius:
        (RADIUS.picture + (RADIUS.cover - RADIUS.picture) * open) /
        (rest + (scale - rest) * open),
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: x - width / 2,
          top: y - height / 2,
          width,
          height,
          borderRadius: RADIUS.picture,
          boxShadow: COVER_SHADOW,
          ...(over ? { zIndex: 1 } : {}),
        },
        move,
      ]}
    >
      <Animated.View style={[{ width, height, overflow: "hidden" }, corner]}>
        {children}
      </Animated.View>
    </Animated.View>
  )
}
