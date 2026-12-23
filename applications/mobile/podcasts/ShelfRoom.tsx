// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { useShelfFrame } from "./usePageFrame"

/** How wide the tiles fade out before the strip. */
const FADE = 16

/**
 * The room a row scrolls sideways in (see `shelfFrame`). Beside a closed iPhone Duo's strip of
 * buttons the tiles fade into the page instead of ending in a hard line in the middle of it.
 */
export function ShelfRoom({ children }: { children: ReactNode }) {
  const { outside } = useShelfFrame()
  const background = useCSSVariable("--color-background") as string
  const atRight = outside.marginRight > 0
  return (
    <View style={outside}>
      {children}
      {atRight || outside.marginLeft > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: FADE,
            ...(atRight ? { right: 0 } : { left: 0 }),
            backgroundImage: `linear-gradient(${atRight ? 90 : 270}deg, ${background}00, ${background})`,
          }}
        />
      ) : null}
    </View>
  )
}
