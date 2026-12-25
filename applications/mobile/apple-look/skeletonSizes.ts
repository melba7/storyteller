// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
//
// A loading shape and what replaces it take their sizes from here, so nothing jumps.
import { ORDER_ROW, TEXT_ROW } from "@/modules/podcasts/episodeRowSize"

import { BUTTON } from "./look"

/** A loading row in an order: the cover and two bars beside it. */
export const EPISODE_ROW = {
  square: ORDER_ROW.picture,
  height: ORDER_ROW.height,
  radius: 5,
  gap: ORDER_ROW.gap,
  barHeight: 12,
} as const

/** The lines of a row with text, at the text size of the design: the date, a title, some text. */
const LINES = { date: 16.1, title: 21.46, text: 19.67 } as const

/** A loading row with text, laid out as `EpisodeRow`: two lines of title and two of text. */
export const EPISODE_LIST_ROW = {
  ...TEXT_ROW,
  radius: 5,
  pill: { width: 74, height: BUTTON.small },
  line: 1,
} as const

/** The height of a loading row with text, as a real one has it at this text size. */
export function episodeListRowHeight(textScale = 1) {
  const { above, overPill, pill, below, line } = EPISODE_LIST_ROW
  const words = LINES.date + 2 * LINES.title + 2 * LINES.text
  return above + words * textScale + overPill + pill.height + below + line
}

const between = (least: number, most: number, value: number) =>
  Math.max(least, Math.min(most, value))

/** How many loading rows fill a window. A row is one in an order, unless its height is given. */
export function skeletonRowCount(
  windowHeight: number,
  rowHeight: number = EPISODE_ROW.height,
) {
  return between(4, 12, Math.ceil(windowHeight / rowHeight))
}

/** How many loading rows of a grid fill a window. */
export function skeletonGridRows(windowHeight: number, rowHeight: number) {
  return between(1, 8, Math.ceil(windowHeight / rowHeight))
}

/** One of the two lines under a show's cover in a grid, at the text size of the design. */
export const SHOW_CELL_LINE = 17.88

/**
 * Where a loading shape stands: on a loading page that already keeps clear of the side insets,
 * in a list without side padding, or in a container that has the page's padding.
 */
export type SkeletonPlace = "belowBar" | "page" | "padded"

/** The side padding that lines a loading shape up with the content that follows it. */
export function skeletonSides(
  place: SkeletonPlace,
  frame: { left: number; right: number },
  insets: { left: number; right: number },
) {
  if (place === "padded") return { paddingLeft: 0, paddingRight: 0 }
  const taken = place === "belowBar" ? insets : { left: 0, right: 0 }
  return {
    paddingLeft: Math.max(0, frame.left - taken.left),
    paddingRight: Math.max(0, frame.right - taken.right),
  }
}
