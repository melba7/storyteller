// LOFI-FORK: where the reader's page, its buttons and its bottom line stand (see
// docs/POLISH-DESIGN.md, FORK.md). Pure, so it is tested without a phone.
//
// The reader draws its bars itself: a tap on the page shows and hides them, and the page must not
// move then. They stand where iOS puts the buttons of all other pages (measured in Apple Podcasts on
// Mo's iPhone Duo): in the strip at the side, which holds the clock too, or in a row on top.
//
// An open phone that is held upright has an empty part under its page for the hand (Mo's wish). There
// the words also get the bar's room while the bars are away, and only the page's end moves.
import {
  STRIP,
  besideStrip,
  lyingFold,
  standingFold,
} from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"
import { miniForm } from "@/apple-look/mini/miniRules"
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
export interface Low {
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
  /** What the words of the book keep free beside the bars. */
  page: Insets
  /** How much at the window's lower edge stays empty for the hand that holds the phone, or 0. */
  hand: number
  /** Where the fold stands between two pages, or null when there is one. */
  fold: number | null
  /** The bar with the cover, the chapter and the play button. */
  line: Low
}

/** From the glass to the edge of the screen, in the strip and at the bottom. */
export const EDGE = 24
/** In the strip: one button every 52, as iOS has them there, and 12 between two pieces of glass. */
export const STRIP_STEP = 52
export const STRIP_GAP = 12
/** Above this height a window that stands is a closed phone's. An open one is 669 high. */
const OPEN_HEIGHT = 672
/** Between the row of buttons on top and the sides of a page. */
const SIDE = 20
/** Between the last line of the book and the bar under it, at least. */
const ABOVE_LINE = 12
/** The clock and the battery on an open phone that stands. */
const CLOCK = 145
/**
 * Where the hand holds an open phone that stands. That is 22 mm of its glass, and 25 with the frame:
 * a thumb's width, and as much as a Kindle has under its page. The words went down to 14 mm above
 * the glass's edge, and the bar was where the thumb is.
 */
const HAND = 132

/**
 * Where iOS has the app's mini player, measured in every position. It stands in the middle of what
 * the strip leaves, for which iOS counts 76 here, and keeps at least 50 at both sides, or 21 where
 * there is no strip.
 */
const MINI = {
  strip: 76,
  sides: { strip: 50, none: 21 },
  widest: { flat: 690, strip: 346, none: 400 },
  /** Half folded: in the left half, clear of the fold. */
  half: { left: 55, width: 346 },
} as const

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

/** The bar under the page: the place and the width of the app's mini player in the same window. */
function lineOf(
  window: Size,
  strip: "left" | "right" | null,
  bent: boolean,
  hand: number,
): Low {
  const box = { bottom: Math.max(EDGE, hand), height: BUTTON.height }
  const { half, sides, widest } = MINI
  const fold = standingFold(window)
  if (fold !== null && bent)
    return {
      ...box,
      left: half.left,
      right: window.width - half.left - half.width,
    }
  const beside = strip ? "strip" : "none"
  const room = window.width - (strip ? MINI.strip : 0)
  const width = Math.min(
    room - 2 * sides[beside],
    fold === null ? widest[beside] : widest.flat,
  )
  const side = (room - width) / 2
  return {
    ...box,
    left: side + (strip === "left" ? MINI.strip : 0),
    right: side + (strip === "right" ? MINI.strip : 0),
  }
}

/**
 * `edge` is where iOS has the strip, or null on a phone without one. `bent` while the open phone is
 * half folded: only the bar at the bottom moves then, the book's pages stay as they are.
 */
export function readerPlace(
  window: Size,
  insets: Insets,
  edge: "leading" | "trailing" | null,
  bent = false,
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
  const hand = lyingFold(window) === null ? 0 : HAND
  const line = lineOf(window, strip, bent, hand)
  return {
    bar,
    fold,
    page: { left, right, top, bottom: line.bottom + line.height + ABOVE_LINE },
    hand,
    line,
  }
}

/**
 * What the words keep free with the bars as they are: shown, away, or over the page, which is a
 * setting and gives the words the whole window. The part for the hand stays empty in all three.
 */
export function pageWith(
  bars: "shown" | "away" | "over",
  { page, hand }: Pick<ReaderPlace, "page" | "hand">,
  insets: Insets,
): Insets {
  if (bars === "over")
    return {
      ...page,
      top: insets.top,
      bottom: Math.max(insets.bottom, 8, hand),
    }
  return bars === "away" && hand > 0 ? { ...page, bottom: hand } : page
}

/**
 * The room for what the reader says when there is no page to show: from the row with Back, or beside
 * the strip, down to the edge, as there is no bar at the bottom then. On a phone that stands half
 * folded it is the half under the fold, where a finger finds the button.
 */
export function messageRoom(
  window: Size,
  insets: Insets,
  edge: "leading" | "trailing" | null,
  bent = false,
): Insets {
  const { bar, page } = readerPlace(window, insets, edge)
  const low = bar.kind === "strip" ? EDGE : 0
  return {
    ...besideStrip(insets, edge),
    top: (bent ? lyingFold(window) : null) ?? page.top,
    bottom: Math.max(low, insets.bottom),
  }
}

/** From this width on the words keep as much room beside three buttons as the app's own have. */
const SENTENCES_FROM = 340

/**
 * What a bar of this width holds. long: one sentence back, play and one sentence on, then the cover
 * and the words, as in the app's long mini player. sentences: the same three after the words. short:
 * only play, and the "…" menu has the other two.
 */
export function lineForm(width: number): "short" | "sentences" | "long" {
  if (miniForm(width, false) === "long") return "long"
  return width >= SENTENCES_FROM ? "sentences" : "short"
}

/** How wide the bar is. */
export const lineWidth = (window: Pick<Size, "width">, line: Low): number =>
  window.width - line.left - line.right
