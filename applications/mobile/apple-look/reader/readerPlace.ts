// LOFI-FORK: where the reader's page, its buttons and its bottom line stand (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// The reader draws its bars itself: a tap on the page shows and hides them, and the page must not
// move then. They stand where iOS puts the buttons of all other pages (measured in Apple Podcasts on
// Mo's iPhone Duo): in the strip at the side, which holds the clock too, or in a row on top.
import { STRIP, lyingFold, standingFold } from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"
import { fillsScreen } from "@/apple-look/sheetFrame"

interface Size {
  width: number
  height: number
}

interface Insets {
  top: number
  bottom: number
  left: number
  right: number
}

/** A box that stands at the page's bottom: how far it is from the window's edges. */
interface Low {
  left: number
  right: number
  bottom: number
  height: number
}

export interface ReaderPlace {
  /** The buttons: one column in the strip, or a row on top. */
  bar:
    | { kind: "strip"; side: "left" | "right"; top: number }
    | { kind: "row"; top: number; left: number; right: number }
  /** What the words of the book keep free. It is the same with and without the bars. */
  page: Insets
  /** Where the fold stands between two pages, or null when there is one. */
  fold: number | null
  /** The line with the cover, the chapter and the play button. */
  line: Low
  /** The track that goes through the chapter's pages. */
  track: Low
}

/** From the glass to the edge of the screen, in the strip and at the bottom. */
const EDGE = 24
/** A phone that lies is low, and its page needs the height. */
const LOW_EDGE = 12
/** Above this height a window that stands is a closed phone's. An open one is 669 high. */
const OPEN_HEIGHT = 672
/** Between the glass and the sides of a page. */
const SIDE = 20
/**
 * The page's words stand so far from the fold and from the edge beside it, and as far from the sides
 * of a phone that lies. What stands under them begins where they do.
 */
const WIDE_SIDE = 28
/** A finger's height for the track, which is only a thin line 10 above the glass. */
const TRACK = 24
const ABOVE_LINE = 10
/** From here on a page that is wider than high has two columns (LofiReaderPage.swift). */
const TWO_COLUMNS = 600
/** The clock and the battery on an open phone that stands. */
const CLOCK = 145
/** The bottom line on a wide page, as wide as Apple's mini player there. */
const WIDEST = 400

function stripTop(window: Size, side: "left" | "right"): number {
  // On a closed phone that lies the camera is at the top of a strip at the left, or at the bottom
  // of one at the right.
  if (fillsScreen(window)) return side === "left" ? 80 : EDGE
  // The left half of Split View has neither the clock nor the camera.
  if (side === "left") return EDGE
  // Under the clock and the battery. A closed phone has its camera above them.
  return window.height > OPEN_HEIGHT ? 174 : 124
}

function barOf(
  window: Size,
  insets: Insets,
  strip: "left" | "right" | null,
): ReaderPlace["bar"] {
  if (strip) return { kind: "strip", side: strip, top: stripTop(window, strip) }
  // The clock of an open phone that stands is in the same row.
  if (lyingFold(window) !== null)
    return { kind: "row", top: EDGE, left: SIDE, right: CLOCK }
  return {
    kind: "row",
    top: Math.max(8, insets.top),
    left: Math.max(16, insets.left),
    right: Math.max(16, insets.right),
  }
}

/** `edge` is where iOS has the strip, or null on a phone without one. */
export function readerPlace(
  window: Size,
  insets: Insets,
  edge: "leading" | "trailing" | null,
): ReaderPlace {
  const strip = edge && (edge === "leading" ? "left" : "right")
  const bar = barOf(window, insets, strip)
  const fold = standingFold(window)
  let left = strip === "left" ? Math.max(STRIP, insets.left) : insets.left
  let right = strip === "right" ? Math.max(STRIP, insets.right) : insets.right
  // Two pages that meet at the fold are equally wide.
  if (fold !== null) left = right = Math.max(left, right)
  const top =
    bar.kind === "strip" ? EDGE : bar.top + BUTTON.height + SPACE.insideCard

  const low = fillsScreen(window)
  const bottom = low ? LOW_EDGE : EDGE
  const box = { bottom, height: BUTTON.height }
  const room = window.width - left - right
  // One form in every window: the glass, and the track right above it. Beside a second page they
  // stand under the right one, and nothing lies across the fold.
  const wide = low || fold !== null
  const pair = wide && room >= TWO_COLUMNS
  const column = pair ? room / 2 : room
  const side = Math.max(wide ? WIDE_SIDE : SIDE, (column - WIDEST) / 2)
  const sides = {
    left: left + (room - column) + side,
    right: right + side,
  }
  const above = bottom + BUTTON.height + ABOVE_LINE - TRACK / 2
  return {
    bar,
    fold,
    page: { left, right, top, bottom: above + TRACK },
    track: { ...sides, bottom: above, height: TRACK },
    line: { ...sides, ...box },
  }
}

/** The bottom line has the buttons for one sentence back and on only where its words keep room. */
export function lineHasSentences(window: Size, line: Low): boolean {
  return window.width - line.left - line.right >= WIDEST
}
