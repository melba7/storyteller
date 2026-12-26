// LOFI-FORK: the sizes both halves of the app are drawn with (see docs/POLISH-DESIGN.md, FORK.md).
//
// They are what Apple Podcasts has on Mo's iPhone Duo. Text sizes are in apple-look/type.ts and
// colours in apple-look/tone.ts.

/** Distances between things, in points. */
export const SPACE = {
  /** Between two shelves of a page. */
  shelves: 40,
  /** Under a section's heading, before its tiles or rows. */
  underHeading: 13,
  /** Under a page's grey line of facts, before its first row of covers. */
  underFacts: 16,
  /** Between a cover and its first line. */
  underCover: 9,
  /** Between two rows of a grid of covers. */
  gridRows: 20,
  /** Between a big card and what follows it. */
  underCard: 35,
  /** What a card and a group keep free inside. */
  insideCard: 16,
  /** Between a picture and the words beside it. */
  besidePicture: 12,
} as const

/** Corners, in points. Something inside a rounded box has the box's radius less the gap. */
export const RADIUS = {
  /** Big cards and category tiles. */
  card: 14,
  /** Settings groups. */
  group: 26,
  /** A note on a page, such as "Ads skip by themselves on this show". */
  note: 12,
  /** The picture in a player and alone on a page. */
  picture: 10,
  /** Covers on shelves and in grids. */
  cover: 6,
  /** Covers of 100 points or less. */
  smallCover: 5,
} as const

/** The corner of a cover this wide: small in a row, a little more on a shelf, more where it is alone. */
export function coverRadius(width: number): number {
  if (width <= 100) return RADIUS.smallCover
  return width <= 240 ? RADIUS.cover : RADIUS.picture
}

/** Buttons, in points. */
export const BUTTON = {
  /** The main pill and the round buttons beside it. */
  height: 48,
  /** The least width of a show's and a book's main pill. */
  pillWidth: 204,
  /** Between that pill and a round button. */
  besidePill: 14,
  /** Between two round buttons. */
  between: 10,
  /** The small pill in rows and on cards. */
  small: 29,
  /** The least a finger needs. */
  touch: 44,
} as const

/** One soft shadow, under a cover that stands alone. Covers on shelves have none. */
export const COVER_SHADOW = "0px 2px 16px rgba(0, 0, 0, 0.15)"

/** How long our own moves take, in milliseconds. iOS's pushes, sheets and menus are its own. */
export const MOVE = {
  /** A symbol that changes, a button that answers. */
  quick: 200,
  /** A panel in the player, a cover that grows when it plays. */
  panel: 330,
  /** The fade that stands for every move when Reduce Motion is on. */
  still: 200,
} as const
