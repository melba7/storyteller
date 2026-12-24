// LOFI-FORK: the podcasts section's player screen (see FORK.md).
import { View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated"

import {
  HEADER_ART_RADIUS,
  type Rect,
  artworkMorph,
} from "@/modules/podcasts/playerFrame"

import { Artwork } from "./Artwork"

/** The corner of the contained square, as `Artwork` draws a big one. */
const CONTAINED_RADIUS = 16

/**
 * The player's artwork in `rect` (see `artworkRect`). Edge to edge it is as wide as the sheet
 * with square corners, cut off where the room ends, its lower part fading into the sheet's
 * colour (`fadeTo`) as the Home card's artwork does. With `contained` it is a rounded square.
 *
 * As a panel opens (`progress` from 0 to 1) it shrinks into the header's thumbnail at `thumb`
 * and gives way to it; closing reverses. With Reduce Motion it only fades.
 */
export function PlayerArtwork({
  uri,
  rect,
  thumb,
  progress,
  fadeTo,
  contained = false,
}: {
  uri: string | null
  rect: Rect
  /** The top left corner of the header's thumbnail. */
  thumb: { x: number; y: number }
  progress: SharedValue<number>
  /** The sheet's "#rrggbb" colour where the artwork ends. */
  fadeTo: string
  contained?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const to = artworkMorph(rect, thumb)
  const radius = contained ? CONTAINED_RADIUS : 0
  const morph = useAnimatedStyle(() => {
    const p = progress.get()
    if (reduceMotion) return { opacity: 1 - p, borderRadius: radius }
    // The corner is drawn before the scale, so it is made as much bigger.
    return {
      opacity: Math.min(1, Math.max(0, (1 - p) / 0.15)),
      borderRadius: radius + (HEADER_ART_RADIUS / to.scale - radius) * p,
      transform: [
        { translateX: to.translateX * p },
        { translateY: to.translateY * p },
        { scale: 1 + (to.scale - 1) * p },
      ],
    }
  })
  const fade = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 2 * progress.get()),
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          overflow: "hidden",
        },
        morph,
      ]}
    >
      {contained ? (
        <Artwork uri={uri} size={rect.width} />
      ) : (
        <>
          <Artwork
            uri={uri}
            size={rect.width}
            className="rounded-none border-0"
          />
          <Animated.View
            style={[
              { position: "absolute", left: 0, right: 0, bottom: 0 },
              { height: rect.height * 0.5 + 1 },
              fade,
            ]}
          >
            <View
              style={{
                flex: 1,
                backgroundImage: `linear-gradient(180deg, ${fadeTo}00, ${fadeTo})`,
              }}
            />
          </Animated.View>
        </>
      )}
    </Animated.View>
  )
}
