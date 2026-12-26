// LOFI-FORK: what stands where at the top of a show's page (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure, so it is tested without a phone. The numbers are Apple Podcasts' on Mo's iPhone Duo and on
// an iPhone: the pill stands a little over the middle of the window, and the picture, as wide as the
// page, melts into the page's colour around it.
import { fillsScreen } from "@/apple-look/sheetFrame"
import { type Rgb } from "@/apple-look/tone"

/** The page's colour while the picture's is not known, and for a picture without one. */
export const PLAIN_PAGE: Rgb = [48, 48, 48]

/** The column of words beside the list on the open phone. */
export const HEAD_COLUMN = 340

/** Where a list's heading starts in the right half of the open phone, from the glass's upper edge. */
export const LIST_TOP = 33

/** What a left half that scrolls by itself keeps free under its end, for the mini player. */
export const PANE_BOTTOM = 104

export interface ShowTop {
  /** The picture is this square, from the page's upper edge. */
  side: number
  /** Down to here it is whole. */
  from: number
  /** From here on there is only the page's colour. */
  to: number
  /** Where the white pill starts. */
  pill: number
}

/** What stays free over and under the fold of a phone that is half folded and held upright. */
export const OFF_FOLD = 24

/** The part of a cover over the small print at its foot. */
const FOOT = 0.92

export function showTop(
  { width, height }: { width: number; height: number },
  /** Where the fold lies while the phone is half folded (`lyingFold`). The pill starts under it. */
  fold: number | null = null,
): ShowTop {
  const usual = Math.min(width * 0.877, height * 0.475)
  const pill = Math.round(fold === null ? usual : fold + OFF_FOLD)
  return {
    side: width,
    from: Math.round(pill - width * 0.11),
    // Many covers name their publisher at the foot. That is gone before it, not half there.
    to: Math.round(Math.min(width * FOOT, pill + 85)),
    pill,
  }
}

/** How wide a picture melts at its left, beside a strip of buttons there. */
export const MELT_LEFT = 32

/**
 * How far from the window's edge the picture starts. It lies under the clock and the buttons, but
 * in the left half of Split View they stand at the left, where most covers have their name. There
 * it starts beside them and melts into the page's colour on the way. `left` is where words start.
 */
export function pictureStart(
  strip: "leading" | "trailing" | null,
  left: number,
): number {
  return strip === "leading" ? left - MELT_LEFT : 0
}

/** The whole cover at the left of the words, on a phone on its side. */
export interface CoverBeside {
  side: number
  /** It starts so far under the glass's upper edge. */
  top: number
  /** Between it and the words. */
  gap: number
}

/**
 * On a phone on its side a cover from edge to edge would be twice as high as the glass, and one over
 * the words would push the buttons under the mini player. There the cover of a show or an episode
 * stands whole at the left, and the name, the buttons and the words at its right. Where the bar lies
 * over the page it starts under the bar's buttons. Null in every other window.
 */
export function coverBeside(
  room: { width: number; height: number },
  bar: { height: number; atSide: boolean },
): CoverBeside | null {
  if (!fillsScreen(room)) return null
  return { side: 200, top: bar.atSide ? 36 : bar.height, gap: 24 }
}

/**
 * True when a page has a white clock and battery of its own: only while it is the focused page with
 * the coloured head under them. A page left under another, or in another tab, keeps its entry in
 * the status bar's stack otherwise, and pages with none of their own would show a white clock on
 * white.
 */
export function whiteClock(page: {
  focused: boolean
  /** The head is there, and no page of an error in its place. */
  hasHead: boolean
  /** It was scrolled away, or the clock stands beside it. */
  headGone: boolean
}): boolean {
  return page.focused && page.hasHead && !page.headGone
}

/** The parts of a page's colour as the themes and `colorOf` write it, "#0b1426" or "rgb(1, 49, 98)". */
export function rgbOf(color: string): Rgb {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(color)
  const [red = 0, green = 0, blue = 0] = hex
    ? hex.slice(1).map((part) => Number.parseInt(part, 16))
    : (color.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
  return [red, green, blue]
}

const MELT_STEPS = 10

/**
 * The colours of a gradient that hides a picture under the page's colour along an S-curve, so that
 * neither end of it can be seen. The page's own colour gets more solid with each step: a gradient
 * from "transparent" would go by way of grey.
 */
export function melt(page: Rgb): string {
  return Array.from({ length: MELT_STEPS + 1 }, (_, step) => {
    const way = step / MELT_STEPS
    const cover = way * way * (3 - 2 * way)
    return `rgba(${page.map(Math.round).join(", ")}, ${cover.toFixed(3)})`
  }).join(", ")
}

/** The line of facts: what the show is about and how often it comes. The publisher is a link. */
export function showFacts(categories: readonly string[], frequency: string) {
  const category =
    categories.find((name) => !name.includes("›")) ?? categories[0] ?? ""
  return [category, frequency].filter((part) => part !== "")
}

/** What a letter of the text under the picture is wide, with Bold Text and one step larger. */
const LETTER = 8.6

/** A guess whether a text needs no more than two lines of `width`, before it was laid out. */
export function fitsTwoLines(words: string, width: number) {
  return words.length <= Math.floor((width / LETTER) * 1.85)
}

/** The field's words, the longest first. The last ones are for very large text. */
const FIELD_WORDS = [
  "Search episodes and transcripts",
  "Episodes and transcripts",
  "Search",
] as const

/** What a letter in the field is wide at the text size of the design, with Bold Text. */
const FIELD_LETTER = 8.2

/** What the words cannot have of the field: 16 and 12 at its ends, 18 for the magnifier, two gaps of 8. */
const BESIDE_WORDS = 62

/** The words for a field that is so wide: iOS cuts longer ones off in a letter. */
export function fieldWords(width: number, textScale: number): string {
  const letters = Math.floor(
    (width - BESIDE_WORDS) / (FIELD_LETTER * textScale),
  )
  return FIELD_WORDS.find((words) => words.length <= letters) ?? "Search"
}
