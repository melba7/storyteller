// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"
import { useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useWhenSeen } from "@/apple-look/useWhenSeen"
import {
  type PageFrame,
  pageFrame,
  shelfFrame,
} from "@/modules/podcasts/pageFrame"

/**
 * The frame a page's shelves and grids are laid out in: each side's padding (at least 16 pt, 20 on
 * a big iPhone, or its safe-area inset) and the width to size tiles from. It reads the measured window and
 * insets on every render, so a fold, an unfold or a turn re-lays the page out in place, with
 * nothing remounted.
 */
export function usePageFrame(): PageFrame {
  const { width } = useWhenSeen(useWindowDimensions())
  const insets = useWhenSeen(useSafeAreaInsets())
  return pageFrame(width, insets)
}

/** The same for a row that scrolls sideways. Draw it in a `ShelfRoom`. */
export function useShelfFrame() {
  return shelfFrame(usePageFrame(), useWhenSeen(useVerticalBarEdgeIOS()))
}
