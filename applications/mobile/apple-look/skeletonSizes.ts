// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
//
// A loading shape and what replaces it take their sizes from here, so nothing jumps.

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
  maxWidth: 430,
  cover: { width: 76, height: 114 },
  buttonsHeight: 48,
} as const

/** The card in a room this wide, at the normal text size. */
export function continueCardSize(roomWidth: number) {
  const { padding, cover, gap, buttonsHeight, maxWidth } = CONTINUE_CARD
  return {
    width: Math.max(0, Math.min(maxWidth, roomWidth)),
    height: padding * 2 + cover.height + gap + buttonsHeight,
  }
}

/** A loading episode row: a square for the picture and two bars beside it. */
export const EPISODE_ROW = {
  square: 56,
  radius: 8,
  gap: 12,
  barHeight: 14,
} as const

/**
 * A loading row in a list of episodes, laid out as `EpisodeRow`: 12 pt above and below, the
 * words beside the 96 pt artwork, then 8 pt and the row of the play capsule and the 44 pt "..."
 * button, and a 1 pt line under it.
 */
export const EPISODE_LIST_ROW = {
  padding: 12,
  artwork: 96,
  radius: 8,
  gap: 8,
  buttons: 44,
  capsule: { width: 88, height: 32 },
  line: 1,
} as const

/** The height of a loading episode row, as a real one with a short title has it. */
export function episodeListRowHeight() {
  const { padding, artwork, gap, buttons, line } = EPISODE_LIST_ROW
  return padding * 2 + artwork + gap + buttons + line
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

/**
 * How many loading rows fill a window. A row is its square with 8 pt above and below, unless
 * its height is given.
 */
export function skeletonRowCount(
  windowHeight: number,
  rowHeight: number = EPISODE_ROW.square + 16,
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
