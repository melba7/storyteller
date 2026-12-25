// LOFI-FORK: where everything stands in both players (see docs/POLISH-DESIGN.md, FORK.md).
//
// One pure function for every window. The distances are Apple Podcasts' on the open iPhone Duo held
// upright, set closer where there is less height. The player is a picture and a block of controls:
// one above the other, or side by side on a phone on its side and on the open Duo, where they lie
// at both sides of the fold. A panel (the queue, the chapters) takes the picture's place, and the
// block never moves. Nothing is measured, so the first picture is the right one.
import { lyingFold, standingFold } from "@/apple-look/foldRules"

export interface PlayerWindow {
  width: number
  height: number
  /** What iOS keeps for itself at each edge. */
  insets: { top: number; bottom: number; left: number; right: number }
  /** The side of the iPhone Duo's strip, or null where the bars run along the top. */
  strip: "leading" | "trailing" | null
  /** The phone is half folded. */
  bent: boolean
  fontScale: number
}

export interface PlayerContent {
  /** How many lines the title needs. It gets two at most. */
  titleLines: number
  /** The picture's width over its height: 1, and less for a book's cover. */
  shape: number
  /** How high it is what stands between the buttons and the last row (the volume, a pill), or 0. */
  middle: number
}

export interface PlayerPlan {
  /** One column, or the picture beside the controls. */
  beside: boolean
  /** The picture while it plays, by its middle. Paused it is `PAUSED` of that. */
  picture: { x: number; y: number; width: number; height: number } | null
  /** The controls. In a column they stand on `bottom`, beside the picture in the middle. */
  block: { left: number; width: number; bottom: number }
  /** The space over the buttons, over what is in the middle and over the last row. */
  gaps: { buttons: number; middle: number; row: number }
  /** How many lines the title may take before it ends in "…". */
  titleLines: 1 | 2
  /** What takes the picture's place. `fade` is how much of its foot fades out. */
  panel: {
    left: number
    top: number
    width: number
    height: number
    fade: number
  }
  /** The middles of Close and "…", drawn by us in the strip or in a corner. */
  corner: { x: number; close: number; menu: number | null } | null
  /** The middle of the grey bar at the top, or null where Close is a button. */
  grabber: number | null
  /** How far down the glass the track lies, from 0 to 1: the ground has another colour there. */
  trackAt: number
}

/** The picture is this much smaller while it is paused. */
export const PAUSED = 0.73
/** The small picture at the head of a panel. */
export const HEAD_PICTURE = 56
/** How much the words of the players grow with the text size. */
export const WORDS_MAX_SCALE = 1.4

/** The rows of the block, in points. The times lie over the foot of the track's touch area. */
export const ROW = {
  track: 44,
  times: 43,
  timesOver: 12,
  buttons: 48,
  volume: 40,
  last: 44,
} as const

/** How wide Skip Ad is for a finger while it is a filled capsule with its words. */
export const AD_BOX = 92

/** The line heights of date, title and second line as they are written (apple-look/type.ts). */
const LINE = { date: 17.88, title: 25.04, second: 25.04 } as const

const TALL_FROM = 800
const LOW_UNDER = 500
/** A phone on its side: wide, and short of height. */
export const isLow = ({ width, height }: { width: number; height: number }) =>
  width > height && height < LOW_UNDER
/** The widest the controls get in one column. */
const WIDEST = 513
const SIDE = { strip: 20, plain: 32, half: 36 } as const
/** Between the picture and the date. */
const OVER_WORDS = 31
/** From here on the strip begins with the closed phone's camera, which its clock stands under. */
const CAMERA_FROM = 672
/** How far the strip's buttons stand from the edge of the glass, by their middle. */
const STRIP_MIDDLE = 48
/** From the middle of Close to the middle of "…". */
const STRIP_STEP = 60

export const wordScale = (fontScale: number) =>
  Math.min(WORDS_MAX_SCALE, Math.max(0.8, fontScale || 1))

/** The row at the head of a panel: the small picture, or two lines of larger text. */
export const headHeight = (fontScale: number) =>
  Math.max(HEAD_PICTURE, 46 * wordScale(fontScale))

const wordsHeight = (lines: number, fontScale: number) =>
  (LINE.date + LINE.title * lines + LINE.second) * wordScale(fontScale)

/** Everything under the words: track, times, buttons, middle and last row. */
const controlsHeight = (gaps: PlayerPlan["gaps"], middle: number) =>
  ROW.track +
  ROW.times -
  ROW.timesOver +
  gaps.buttons +
  ROW.buttons +
  (middle > 0 ? gaps.middle + middle : 0) +
  gaps.row +
  ROW.last

/** The room of a picture of this shape: a tall cover may be higher than a square one. */
function fit(shape: number, width: number, height: number) {
  const square = Math.min(width, height)
  if (shape >= 1) return { width: square, height: square / shape }
  const tall = Math.min(height, width / shape, square * 1.2)
  return { width: tall * shape, height: tall }
}

function cornerOf(window: PlayerWindow, low: boolean): PlayerPlan["corner"] {
  const { width, height, strip } = window
  if (strip === null) return low ? { x: 28, close: 28, menu: null } : null
  const x = strip === "leading" ? STRIP_MIDDLE : width - STRIP_MIDDLE
  // On a phone on its side the camera is at the strip's top (left) or at its bottom (right).
  const top = low
    ? strip === "leading"
      ? 82
      : 24
    : height > CAMERA_FROM
      ? 174
      : 124
  const close = top + 24
  return { x, close, menu: close + STRIP_STEP }
}

export function playerPlan(
  window: PlayerWindow,
  content: PlayerContent,
): PlayerPlan {
  const { insets, strip, fontScale } = window
  const low = isLow(window)
  const fold = standingFold(window)
  return low || fold !== null
    ? besidePlan(window, content, fold, low)
    : columnPlan(window, content, lyingFold(window), {
        side: strip === null ? SIDE.plain : SIDE.strip,
        insets,
        fontScale,
      })
}

function columnPlan(
  window: PlayerWindow,
  content: PlayerContent,
  fold: number | null,
  {
    side,
    insets,
    fontScale,
  }: { side: number; insets: PlayerWindow["insets"]; fontScale: number },
): PlayerPlan {
  const { width, height, strip, bent } = window
  const room = width - insets.left - insets.right - 2 * side
  const blockWidth = Math.min(WIDEST, room)
  const left = insets.left + side + (room - blockWidth) / 2
  const bottom =
    insets.bottom > 30 ? insets.bottom + 12 : Math.max(21, insets.bottom)
  const tall = height >= TALL_FROM
  const base = tall
    ? { buttons: 0, middle: 24, row: 22 }
    : { buttons: 0, middle: 16, row: 14 }

  const top = strip !== null ? 24 : fold !== null ? 82 : insets.top + 24
  const words = wordsHeight(content.titleLines > 1 ? 2 : 1, fontScale)
  const foot = (gaps: PlayerPlan["gaps"]) =>
    height - bottom - controlsHeight(gaps, content.middle)
  const areaOf = (gaps: PlayerPlan["gaps"]) => foot(gaps) - words - OVER_WORDS

  // What a long phone has left over goes between the rows, and the rest stays around the picture.
  const spare = areaOf(base) - top - fit(content.shape, blockWidth, 9999).height
  const more = Math.min(16, Math.max(0, spare / 5))
  const gaps = {
    buttons: base.buttons + more,
    middle: base.middle + more,
    row: base.row + more,
  }
  const end =
    bent && fold !== null ? Math.min(areaOf(gaps), fold - 24) : areaOf(gaps)
  const area = end - top
  const size = fit(content.shape, blockWidth, area)
  return {
    beside: false,
    picture:
      area < 96
        ? null
        : { x: left + blockWidth / 2, y: top + area / 2, ...size },
    block: { left, width: blockWidth, bottom },
    gaps,
    titleLines: 2,
    panel: {
      left,
      top,
      width: blockWidth,
      height: foot(gaps) - top,
      fade: 40,
    },
    corner: cornerOf(window, false),
    grabber: strip !== null ? null : fold !== null ? 22 : insets.top + 8,
    trackAt: (foot(gaps) + ROW.track / 2) / height,
  }
}

function besidePlan(
  window: PlayerWindow,
  content: PlayerContent,
  fold: number | null,
  low: boolean,
): PlayerPlan {
  const { width, height, insets, strip, fontScale } = window
  const side = fold !== null ? SIDE.half : 20
  // Beside a notch the words need no more room than iOS keeps; beside the strip they do.
  const from =
    fold !== null || strip === "leading"
      ? insets.left + side
      : Math.max(side, insets.left)
  const to =
    width -
    (fold !== null || strip === "trailing"
      ? insets.right + side
      : Math.max(side, insets.right))
  const margin = low ? 28 : SIDE.half
  const high = height - (low ? insets.bottom : 0) - 2 * margin
  const gap = to - from < 640 ? 24 : 40
  const half =
    fold !== null ? fold - side - from : Math.min(high, (to - from) * 0.52)
  const size = fit(content.shape, half, high)
  const middleY = margin + high / 2

  const gaps = low
    ? { buttons: 0, middle: 10, row: 8 }
    : { buttons: 6, middle: 20, row: 18 }
  const controls = controlsHeight(gaps, content.middle)
  const titleLines = wordsHeight(2, fontScale) + controls > high + 32 ? 1 : 2
  const left = fold !== null ? fold + side : from + half + gap
  const words = wordsHeight(Math.min(titleLines, content.titleLines), fontScale)
  const total = words + controls
  const top = low ? 20 : side
  return {
    beside: true,
    picture: { x: from + half / 2, y: middleY, ...size },
    block: {
      left,
      width: to - left,
      bottom: Math.max(8, height - (middleY + total / 2)),
    },
    gaps,
    titleLines,
    panel: {
      left: from,
      top,
      width: half,
      height: height - top,
      fade: 48,
    },
    corner: cornerOf(window, low),
    grabber: strip === null && !low ? 22 : null,
    trackAt: (middleY - total / 2 + words + ROW.track / 2) / height,
  }
}

/**
 * The middles of the five buttons from the row's middle: speed, back, play, forward, sleep. In a
 * narrow column they move closer, but no two are nearer than a finger needs.
 */
export function transportPlaces(width: number): number[] {
  const outer = Math.min(Math.max(width * 0.37, 98), width / 2 - 22)
  const inner = Math.min(Math.max(width * 0.215, 50), outer - 44)
  return [-outer, -inner, 0, inner, outer]
}

/** The middles of the last row's three to five symbols, its ends under speed and sleep. */
export function lastRowPlaces(width: number, count: number): number[] {
  const outer = Math.min(Math.max(width * 0.37, 98), width / 2 - 22)
  return Array.from({ length: count }, (_, index) =>
    count < 2 ? 0 : -outer + (2 * outer * index) / (count - 1),
  )
}

/** About how many lines a title takes, before it was drawn: a semibold letter is .56 of its size. */
export function titleLinesFor(
  title: string,
  width: number,
  fontScale: number,
): number {
  const letter = 19.67 * wordScale(fontScale) * 0.56
  return Math.max(1, Math.ceil((title.length * letter) / Math.max(1, width)))
}
