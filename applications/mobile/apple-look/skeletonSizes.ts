// LOFI-FORK: the sizes the loading shapes share with the real content (see FORK.md).
//
// A loading shape and what replaces it take their sizes from here, so nothing jumps.

/** A book cover's height for its width, as the shelves' tiles have it. */
const COVER_RATIO = 176 / 116

export function bookCoverSize(width = 116) {
  return { width, height: Math.round(width * COVER_RATIO) }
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
