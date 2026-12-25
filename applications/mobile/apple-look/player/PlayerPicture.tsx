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

import { HEAD_PICTURE, PAUSED, type PlayerPlan } from "./playerPlan"

/** Settles without a bounce, and can be turned round at any moment. */
const SPRING = { duration: MOVE.panel, dampingRatio: 1 } as const

/**
 * The picture stands in the middle of its place, and is smaller while nothing plays. As a panel
 * opens (`progress` from 0 to 1) it shrinks into the panel's head. It is drawn once, in its full
 * size, and only moved and scaled. With Reduce Motion it keeps its size and only fades.
 */
export function PlayerPicture({
  place,
  head,
  playing,
  progress,
  children,
}: {
  place: NonNullable<PlayerPlan["picture"]>
  /** The top left corner of the small picture at the head of a panel. */
  head: { x: number; y: number }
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
  const small = HEAD_PICTURE / height
  const toX = head.x + (width * small) / 2 - x
  const toY = head.y + HEAD_PICTURE / 2 - y
  const move = useAnimatedStyle(() => {
    const open = progress.get()
    if (reduceMotion) return { opacity: 1 - open, transform: [] }
    const rest = PAUSED + (1 - PAUSED) * grown.get()
    return {
      // The head's own small copy has taken over by then.
      opacity: open > 0.98 ? 0 : 1,
      transform: [
        { translateX: toX * open },
        { translateY: toY * open },
        { scale: rest + (small - rest) * open },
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
        (rest + (small - rest) * open),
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
