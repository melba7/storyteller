// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
//
// A loading shape and what replaces it take their sizes from here, so nothing jumps.
import { ORDER_ROW, TEXT_ROW } from "@/modules/podcasts/episodeRowSize"

import { BUTTON } from "./look"

/** A book cover's height for its width, as the shelves' tiles have it. */
const COVER_RATIO = 176 / 116

export function bookCoverSize(width = 116) {
  return { width, height: Math.round(width * COVER_RATIO) }
}

/**
 * The cover in a shelf's or a grid's tile. It is drawn at four fifths of its box, and the tile
 * gives up the blank `room` over and under it, so that it begins where the cover does.
 */
export function bookTileCover(width = 116) {
  const box = bookCoverSize(width)
  const room = Math.floor(box.height * 0.1)
  return {
    room,
    width: Math.round(box.width * 0.8),
    height: box.height - room * 2,
  }
}

/** The cover on a book's page: smaller in a low window, so the buttons stay in view. */
export function bookPageCoverSize(windowHeight: number) {
  return bookCoverSize(windowHeight < 700 ? 144 : 176)
}

/** The "Continue" card on the Books home: the cover's row over the buttons' row. */
export const CONTINUE_CARD = {
  radius: 22,
  padding: 16,
  gap: 14,
  cover: { width: 76, height: 114 },
  buttonsHeight: 48,
} as const

/** The card in a room this wide, at the normal text size. It fills the page, as Mo asked. */
export function continueCardSize(roomWidth: number) {
  const { padding, cover, gap, buttonsHeight } = CONTINUE_CARD
  return {
    width: Math.max(0, roomWidth),
    height: padding * 2 + cover.height + gap + buttonsHeight,
  }
}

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

/** An Up Next card's corner, inner padding, button side and the gap over its buttons. */
export const UP_NEXT_CARD = {
  radius: 22,
  padding: 14,
  button: 44,
  gap: 12,
} as const

/** The room under a card's words that its buttons take. */
export function upNextControlsRoom() {
  const { padding, button, gap } = UP_NEXT_CARD
  return button + padding + gap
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

/** How many loading cells fill a window, in whole rows with 12 pt under each. */
export function skeletonGridCells(
  windowHeight: number,
  cell: number,
  columns: number,
) {
  return between(1, 8, Math.ceil(windowHeight / (cell + 12))) * columns
}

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

/** A picture's corner at this side, the same as `Artwork`'s (rounded-lg, -xl, -2xl). */
export function artworkCorner(size: number) {
  return size <= 56 ? 8 : size <= 140 ? 12 : 16
}
