// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
//
// Where everything stands on the transcript. In one column it takes the whole glass: the words are
// easy to read there, with back, play and forward at their foot. Where the player's own words and
// buttons stay in sight beside a panel, the transcript is a panel like the queue, under the same
// head. Pure, and based only on sizes, so it holds on every phone.
import { lyingFold, standingFold } from "@/apple-look/foldRules"
import {
  type ListRoom,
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
/** Under the status bar, and between the buttons or a panel's head and the words. */
const GAP = 8
/** Under the bar on a phone on its side, which has no height to give away. */
const LOW_FOOT = 12
/** Beside the words, with and without the strip of an iPhone Duo. */
const SIDE = { strip: 20, plain: 32 } as const

/** What the words need to know, on a page of their own and in a panel. */
export interface TranscriptRoom {
  /** How far down the glass this room begins: the ground has another colour there. */
  over: number
  /** The room of the words. */
  text: { left: number; top: number; width: number; height: number }
  /** What the first line keeps free over itself: words begin at the glass's own edge. */
  padTop: number
  /** The words end over this much of a fade, or 0 where the panel around them has its own. */
  fade: number
  /** The search field lies over the Search button, so the field has a button to end the search. */
  overSearch: boolean
  /** The search field, while there is one. The words begin at `below` then. */
  field: {
    left: number
    top: number
    width: number
    twoLines: boolean
    below: number
  }
}

export interface TranscriptFrame extends TranscriptRoom {
  /** The three buttons, by the row's top. */
  bar: { left: number; top: number; width: number }
  /** Close and Search, by their middles. */
  close: { x: number; y: number }
  search: { x: number; y: number }
  /** The room for the title between the two, or null where it has none. */
  title: { left: number; width: number; top: number } | null
}

/**
 * Whether the transcript is a panel of the player and not a page of its own: on the open iPhone Duo
 * beside the controls, and over them while the phone is half folded upright.
 */
export const transcriptInPanel = ({
  width,
  height,
  bent,
}: Pick<PlayerWindow, "width" | "height" | "bent">) =>
  standingFold({ width, height }) !== null ||
  (bent && lyingFold({ width, height }) !== null)

/** The words in a panel. `list` is the room under its head, whose foot fades out by itself. */
export function panelRoom(list: ListRoom, fontScale: number): TranscriptRoom {
  const { top: over, width, height } = list
  const twoLines = searchOnTwoLines(width, fontScale)
  return {
    over,
    text: { left: 0, top: 0, width, height },
    padTop: GAP,
    fade: 0,
    overSearch: false,
    field: {
      left: 0,
      top: 0,
      width,
      twoLines,
      below: (twoLines ? 2 : 1) * HEAD + GAP,
    },
  }
}

/** Whether the count and the arrows need a line of their own under the field. */
export const searchOnTwoLines = (width: number, fontScale: number) =>
  width < NARROW_FIELD || fontScale > 1.3

/** The page of its own. */
export function transcriptFrame(
  window: PlayerWindow,
  plan: PlayerPlan,
): TranscriptFrame {
  const { width, height, insets, strip, fontScale } = window
  const low = isLow(window)

  const side = strip === null && !low ? SIDE.plain : SIDE.strip
  const room = width - insets.left - insets.right - 2 * side
  const wide = Math.min(COLUMN_WIDTH * wordScale(fontScale), room)
  const left = insets.left + side + (room - wide) / 2

  // Without a strip and with height to spare, both buttons stand in a row over the words.
  const row = strip === null && !low
  const rowTop = insets.top + GAP
  const top = row ? rowTop + HEAD + GAP : 0
  // On a phone on its side the player's block stands in the middle, but the bar at the foot.
  const foot = low ? Math.max(LOW_FOOT, insets.bottom) : plan.block.bottom
  const barTop = height - foot - ROW.buttons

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
  return {
    over: 0,
    text: { left, top, width: wide, height: barTop - 12 - top },
    padTop: row ? GAP : 28,
    fade: 36,
    bar: { left, top: barTop, width: wide },
    close,
    search,
    overSearch: row,
    title: row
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
