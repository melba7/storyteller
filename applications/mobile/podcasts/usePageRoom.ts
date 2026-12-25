// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useWindowFrame } from "@/apple-look/WindowFrame"
import { showGrid } from "@/modules/podcasts/libraryView"

import { usePageFrame } from "./usePageFrame"

/** How wide a page's content is, between its sides. In one half of the open phone it is that half's. */
export function usePageRoom(): number {
  const { width } = useWindowFrame()
  const { left, right } = usePageFrame()
  return Math.max(1, width - left - right)
}

/** What a grid of shows is laid out with: its sides, columns, cells and the gap between them. */
export function useShowGrid() {
  const { left, right } = usePageFrame()
  return { left, right, ...showGrid(usePageRoom()) }
}
