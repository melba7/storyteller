// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useVerticalBarEdgeIOS } from "expo-status-bar"

import { useWindowFrame } from "@/apple-look/WindowFrame"
import { useWhenSeen } from "@/apple-look/useWhenSeen"
import {
  type PageFrame,
  pageFrame,
  shelfFrame,
} from "@/modules/podcasts/pageFrame"

/**
 * The frame a page's shelves and grids are laid out in: each side's padding (at least 16 pt, 20 on
 * a big iPhone, or its safe-area inset) and the width to size tiles from. It follows the measured
 * window, so a fold, an unfold or a turn re-lays the page out in place, with nothing remounted.
 */
export function usePageFrame(): PageFrame {
  const window = useWindowFrame()
  return pageFrame(window.width, window)
}

/** The same for a row that scrolls sideways. Draw it in a `ShelfRoom`. */
export function useShelfFrame() {
  return shelfFrame(usePageFrame(), useWhenSeen(useVerticalBarEdgeIOS()))
}
