// LOFI-FORK: how many covers stand beside each other, and how wide they are (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// A wider page shows more covers, not bigger ones. The numbers are what Apple Podcasts has on Mo's
// iPhone Duo; what lies between its positions follows from the same rules.
import { type Room, lyingFold, sideOf, standingFold } from "./foldRules"
import { fillsScreen } from "./sheetFrame"

/** `side` of a page: 16 points between tiles on the open phone, 12 everywhere else. */
export function tileGap(room: Room): number {
  return sideOf(room) > 20 ? 16 : 12
}

/** A grid of shows, of books, or of the categories' tiles. */
export type GridKind = "shows" | "books" | "tiles"

/** What a grid is laid out with. */
export interface GridFrame {
  columns: number
  /** How wide a cell is. */
  cell: number
  /** Between two cells beside each other. */
  gap: number
  /** Between the two cells in the middle: `gap`, or more while the fold is bent there. */
  middle: number
  /** What the grid keeps free at its sides. */
  left: number
  right: number
}

/** About how wide a cell should be, and under what width it is too small to read. */
const CELLS = {
  shows: { best: 185, upright: 185, least: 150 },
  // A whole page of books upright is read from further away than a closed phone.
  books: { best: 118, upright: 148, least: 104 },
  tiles: { best: 185, upright: 185, least: 140 },
} as const

/** What a grid keeps free on either side of the fold while the phone is half folded. */
const FOLD_SIDE = 16

/** Cut to a third of a point, a pixel of the phone, so that a row never becomes a hair too wide. */
const cut = (points: number) => Math.max(1, Math.floor(points * 3) / 3)

export interface Reader {
  /** Very large text: words need room, so there is one cover less in a row. */
  bigWords: boolean
  /** The phone is half folded. */
  bent: boolean
}

const flat: Reader = { bigWords: false, bent: false }

export function gridFrame(
  kind: GridKind,
  room: Room,
  { bigWords, bent }: Reader,
): GridFrame {
  const side = sideOf(room)
  const gap = tileGap(room)
  const left = room.left + side
  const right = room.right + side
  const width = room.width - left - right
  const { best, upright, least } = CELLS[kind]
  const wish = lyingFold(room) === null ? best : upright

  let columns = Math.round((width + gap) / (wish + gap))
  const wide = (count: number) => (width - gap * (count - 1)) / count
  while (columns > 1 && wide(columns) < least) columns -= 1
  if (bigWords) columns -= 1
  // The fold runs through the grid, so as many covers stand on its left as on its right.
  const fold = standingFold(room)
  const across = fold !== null && fold > left && fold < room.width - right
  if (across) columns = 2 * Math.round(columns / 2 - 0.01)
  columns = Math.max(kind === "tiles" && !across ? 1 : 2, columns)

  if (!across || !bent) {
    return { columns, cell: cut(wide(columns)), gap, middle: gap, left, right }
  }
  // Nothing lies on the fold. The covers left of it begin at the page's side, under the heading, and
  // those right of it end at the other one. The half with less room says how wide all of them are.
  const half = Math.min(fold - left, room.width - right - fold) - FOLD_SIDE
  const cell = cut((half - gap * (columns / 2 - 1)) / (columns / 2))
  const middle = cut(width - columns * cell - gap * (columns - 2))
  return { columns, cell, gap, middle, left, right }
}

/** The style of the cell in this column of a row: its width and what lies free before it. */
export function cellStyle(
  { columns, cell, gap, middle }: GridFrame,
  column: number,
) {
  const before =
    column === 0 ? 0 : column === columns / 2 && columns > 1 ? middle : gap
  return { width: cell, marginLeft: before }
}

/**
 * What stands in a row that scrolls sideways: a show's cover, a book's (as high as a show's), a big
 * card, the large cover of a featured show, or a column of three rows.
 */
export type TileKind = "show" | "book" | "card" | "feature" | "row"

export interface ShelfTile {
  width: number
  /** 0 for a column of rows, which is as high as its rows. */
  height: number
  gap: number
  /** From one tile to the next, for `useRestingCard`. */
  step: number
}

/**
 * The line right under a cover with a round button at its end, which New's episodes and the books of
 * "Currently Reading" have. The disc is as high as the line and ends where the cover does. A finger
 * has 44 for it (apple-look/PlayCircle.tsx): from the cover's lower edge down to the letters of the
 * title, so that a tap on the cover or on the title never plays.
 */
export const PLAY_LINE = {
  height: 28,
  /** Between the words and the disc. */
  gap: 8,
  /** Between the line and the title under it. */
  title: 2,
} as const

/** The room for that line's words under a cover this wide. */
export const playLineWords = (cover: number) =>
  cover - PLAY_LINE.height - PLAY_LINE.gap

/** What a row of three or more cards leaves free before the strip. */
const REST = 9
/** The part of the room that one card takes where only one fits. */
const ONE_CARD = 0.707
const CARD_SHAPE = 3 / 4
const BOOK_SHAPE = 2 / 3

function cardIn(run: number, count: number, gap: number): number {
  if (count < 2) return (run - gap) * ONE_CARD
  return count === 2
    ? (run - 2 * gap) / 2.25
    : (run - REST - gap * (count - 1)) / count
}

/**
 * How wide a tile of about `width` is on the half folded phone, so that no tile lies on the fold
 * while its row rests: one of the gaps does, with its middle.
 */
function clearOfFold(width: number, room: Room, most = false): number {
  const fold = standingFold(room)
  const left = room.left + sideOf(room)
  if (fold === null || fold <= left) return width
  const gap = tileGap(room)
  const count = (fold - left + gap) / (width + gap)
  const whole = Math.max(1, most ? Math.ceil(count) : Math.round(count))
  return cut((fold - left + gap / 2) / whole - gap)
}

/**
 * A cover in a row is as wide as one in the grid of shows, within a few points of Apple's, so that
 * rows and grids of a page stand in the same columns. A column of rows takes two of them. A featured
 * show has its whole cover, as wide as a big card. Half folded the tiles move clear of the fold, and
 * a card keeps its height, so that what is under it stays where it is.
 */
export function shelfTile(
  kind: TileKind,
  room: Room,
  { bigWords, bent = false }: Pick<Reader, "bigWords"> & Partial<Reader>,
): ShelfTile {
  const { columns, cell, gap } = gridFrame("shows", room, flat)
  // From the first tile to the strip or the edge of the glass.
  const run = Math.max(1, room.width - room.left - sideOf(room) - room.right)
  // A phone on its side is too low for covers of this size with their words.
  const low = fillsScreen(room)
  const cover = (width: number) =>
    low ? Math.min(cut(room.height * 0.35), width) : width
  const tile = (width: number, height: number) => ({
    width,
    height,
    gap,
    step: width + gap,
  })
  const clear = (width: number, most = false) =>
    bent ? clearOfFold(width, room, most) : width

  if (kind === "card" || kind === "feature") {
    const cards = Math.max(1, Math.round(run / (280 + gap)))
    const most = Math.max(300, room.height * 0.53)
    const width = Math.min(cardIn(run, cards, gap), most * CARD_SHAPE)
    const whole = Math.max(1, Math.floor(width))
    if (kind === "card") {
      return tile(clear(whole), Math.floor(whole / CARD_SHAPE))
    }
    const side = clear(whole, true)
    return tile(side, side)
  }
  if (kind === "row") return tile(clear(2 * cover(cell) + gap), 0)
  const big = gridFrame("shows", room, { ...flat, bigWords: true })
  // The grid never has less than two covers beside each other, a row can.
  const wide =
    big.columns < columns ? big.cell : Math.floor((run - gap) * ONE_CARD)
  const side = cover(bigWords ? wide : cell)
  if (kind === "show") {
    const own = clear(side)
    return tile(own, own)
  }
  const book = clear(cut(side * BOOK_SHAPE))
  return tile(book, bent ? cut(book / BOOK_SHAPE) : side)
}
