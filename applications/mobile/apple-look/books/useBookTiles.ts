// LOFI-FORK: how large the covers of a page are and how many stand in a row (see FORK.md).
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useStandingFold } from "../Halves"
import { WIDE_SIDE } from "../foldRules"

/** How wide the page's content is, and on the open phone how wide a card in its left half is. */
export function useCardRoom(): { room: number; half: number | null } {
  const { width, left } = usePageFrame()
  const fold = useStandingFold()
  // The page's frame counts the two sides of 16 points in.
  const room = width - 32
  return { room, half: fold === null ? null : fold - left - WIDE_SIDE }
}

/** A row of covers that scrolls sideways. `step` is from one cover to the next. */
export function useBookShelf() {
  const { width: page } = usePageFrame()
  const room = page - 32
  const gap = room >= 760 ? 16 : 12
  const width =
    room >= 760 ? 129 : room >= 560 ? 137 : room >= 355 ? 124 : 108
  return { width, gap, step: width + gap }
}

export interface BookGridFrame {
  columns: number
  /** How wide a cover is. */
  cell: number
  gap: number
  /** Between the two covers in the middle: more than `gap` while the fold is bent there. */
  middle: number
  left: number
  right: number
}

/** A grid of covers: three in a row on the closed phone, six on the open one, four upright. */
export function useBookGrid(): BookGridFrame {
  const { width: page, left, right } = usePageFrame()
  const room = page - 32
  const columns = room >= 760 ? 6 : room >= 560 ? 4 : room >= 330 ? 3 : 2
  const gap = room >= 760 ? 16 : 12
  const cell = Math.floor((room - gap * (columns - 1)) / columns)
  return { columns, cell, gap, middle: gap, left, right }
}
