// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useCallback, useEffect, useRef } from "react"
import { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable"
import { type SharedValue, useAnimatedStyle } from "react-native-reanimated"

import { createOpenRow } from "@/modules/podcasts/rowSwipe"

/** The row whose button is out, over all the lists. */
const openRow = createOpenRow()

/** Puts the open row's button away. A list calls it when it starts to scroll, as iOS's own do. */
export function closeOpenRow() {
  openRow.close()
}

/** What a row's Swipeable needs so that only one row is open at a time. */
export function useSwipeRow() {
  const ref = useRef<SwipeableMethods>(null)
  const close = useCallback(() => ref.current?.close(), [])
  useEffect(() => () => openRow.closed(close), [close])
  return {
    ref,
    close,
    /** For `onSwipeableWillOpen`. */
    opened: () => openRow.opened(close),
    /** For `onSwipeableWillClose`. */
    closed: () => openRow.closed(close),
  }
}

/**
 * Draws one side's buttons only while the row is pulled their way. Both sides lie under the row,
 * and where they are wider than it together, one side's buttons stood over the other's or shone
 * through them.
 */
export function useSideLook(
  side: "left" | "right",
  translation: SharedValue<number>,
) {
  const way = side === "left" ? 1 : -1
  return useAnimatedStyle(() => ({
    opacity: translation.get() * way > 0 ? 1 : 0,
  }))
}
