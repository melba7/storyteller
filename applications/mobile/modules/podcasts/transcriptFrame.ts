// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
//
// Where everything stands on the transcript, which takes the whole glass. The words are one column
// that is easy to read, with back, play and forward at its foot. An open iPhone Duo has two halves:
// there the words stand where the player has its picture, and the player's own words and buttons
// stay exactly where they were. Pure, and based only on sizes, so it holds on every phone.
import { lyingFold } from "@/apple-look/foldRules"
import {
  type PlayerPlan,
  type PlayerWindow,
  ROW,
  isLow,
  wordScale,
} from "@/apple-look/player/playerPlan"

/** The widest the words run at the usual text size: the eye loses the start of longer lines. */
export const COLUMN_WIDTH = 620
/**
 * A search field narrower than this has its count and arrows on a line of their own. Beside them
 * the words one types keep about a third of it.
 */
const NARROW_FIELD = 340
/** The round buttons and the search field are this high. */
export const HEAD = 48
/** Under the status bar, and between the buttons and the words. */
const GAP = 8
/** Under the bar on a phone on its side, which has no height to give away. */
const LOW_FOOT = 12
/** Beside the words, with and without the strip of an iPhone Duo. */
const SIDE = { strip: 20, plain: 32 } as const

export interface TranscriptFrame {
  /** The room of the words. */
  text: { left: number; top: number; width: number; height: number }
  /** What the first line keeps free over itself: words begin at the glass's own edge. */
  padTop: number
  /** The words end over this much of a fade. */
  fade: number
  /** Whether the player's own words and buttons stand beside or under them. */
  block: boolean
  /** Otherwise the three buttons, by the row's top. */
  bar: { left: number; top: number; width: number } | null
  /** Close and Search, by their middles. */
  close: { x: number; y: number }
  search: { x: number; y: number }
  /** The search field lies over the Search button, so the field has a button to end the search. */
  overSearch: boolean
  /** The room for the title between the two, or null where it has none or is in the block. */
  title: { left: number; width: number; top: number } | null
  /** The search field, while there is one. The words begin at `below` then. */
  field: {
    left: number
    top: number
    width: number
    twoLines: boolean
    below: number
  }
}

/** Whether the count and the arrows need a line of their own under the field. */
export const searchOnTwoLines = (width: number, fontScale: number) =>
  width < NARROW_FIELD || fontScale > 1.3

export function transcriptFrame(
  window: PlayerWindow,
  plan: PlayerPlan,
): TranscriptFrame {
  const { width, height, insets, strip, fontScale } = window
  const low = isLow(window)
  const standing = plan.beside && !low
  const fold = window.bent ? lyingFold(window) : null

  const side = strip === null && !low ? SIDE.plain : SIDE.strip
  const room = width - insets.left - insets.right - 2 * side
  const column = Math.min(COLUMN_WIDTH * wordScale(fontScale), room)
  const left = standing
    ? plan.panel.left
    : insets.left + side + (room - column) / 2
  const wide = standing ? plan.panel.width : column

  // Without a strip and with height to spare, both buttons stand in a row over the words.
  const row = strip === null && !low
  const rowTop = insets.top + GAP
  const top = row ? rowTop + HEAD + GAP : 0
  // On a phone on its side the player's block stands in the middle, but the bar at the foot.
  const foot = low ? Math.max(LOW_FOOT, insets.bottom) : plan.block.bottom
  const barTop = height - foot - ROW.buttons
  const end = standing ? height : fold !== null ? fold - 24 : barTop - 12

  const corner = plan.corner
  const close = row
    ? { x: left + HEAD / 2, y: rowTop + HEAD / 2 }
    : { x: corner?.x ?? 28, y: corner?.close ?? 28 }
  const search = row
    ? { x: left + wide - HEAD / 2, y: close.y }
    : strip === null
      ? { x: width - 28, y: 28 }
      : { x: close.x, y: corner?.menu ?? close.y + 60 }
  const field = row
    ? { left: left + HEAD + GAP, top: rowTop, width: wide - HEAD - GAP }
    : { left, top: 20, width: wide }
  const twoLines = searchOnTwoLines(field.width, fontScale)
  const block = standing || fold !== null
  return {
    text: { left, top, width: wide, height: end - top },
    padTop: row ? GAP : standing ? 36 : 28,
    fade: standing ? 64 : 36,
    block,
    bar: block ? null : { left, top: barTop, width: wide },
    close,
    search,
    overSearch: row,
    title:
      row && !block
        ? {
            left: left + HEAD + GAP,
            width: wide - 2 * (HEAD + GAP),
            top: rowTop,
          }
        : null,
    field: {
      ...field,
      twoLines,
      below: field.top + (twoLines ? 2 : 1) * HEAD + GAP,
    },
  }
}
