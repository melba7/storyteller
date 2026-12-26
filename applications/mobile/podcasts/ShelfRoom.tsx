// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { type ReactNode } from "react"
import { View } from "react-native"

import { useShelfFrame } from "./usePageFrame"

/**
 * The room a row scrolls sideways in (see `shelfFrame`): from one edge of the glass to the other,
 * so the next tile is seen through the glass of the strip, as in Apple Podcasts.
 */
export function ShelfRoom({ children }: { children: ReactNode }) {
  const { outside } = useShelfFrame()
  return <View style={outside}>{children}</View>
}
