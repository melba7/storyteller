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
  /** Something stands between the buttons and the last row: the volume, or the chapter's pill. */
  middle: boolean
}

export interface PlayerPlan {
  /** One column, or the picture beside the controls. */
  beside: boolean
  /** A panel leaves the words in sight: they stand beside it, or on the other side of the fold. */
  apart: boolean
  /** The picture while it plays, by its middle. Paused it is `PAUSED` of that. */
  picture: { x: number; y: number; width: number; height: number } | null
  /**
   * The cover over the words while a panel stands at the other side of the fold, or null where the
   * panel's head has the small picture.
   */
  cover: { left: number; top: number; width: number; height: number } | null
  /** The controls. In a column they stand on `bottom`, beside the picture in the middle. */
  block: { left: number; width: number; bottom: number }
  /** The space over the buttons, over what is in the middle and over the last row. */
  gaps: { buttons: number; middle: number; row: number }
  /** How many lines the title may take before it ends in "…". */
  titleLines: 1 | 2
  /** What takes the picture's place. */
  panel: {
    left: number
    top: number
    width: number
    height: number
    /** How much of its foot fades out. */
    fade: number
  }
  /** The middles of Close and "…", drawn by us in the strip or in a corner. */
  corner: { x: number; close: number; menu: number | null } | null
  /** The middle of the grey bar at the top, or null where Close is a button. */
  grabber: number | null
  /** How far down the glass the track lies, from 0 to 1: the ground has another colour there. */
  trackAt: number
}

/** The room of a panel's list, by its place on the glass. */
export type ListRoom = { top: number; width: number; height: number }

/** The picture is this much smaller while it is paused. */
export const PAUSED = 0.73
/** The small picture at the head of a panel. */
export const HEAD_PICTURE = 56
/** The one over the words of the open phone, how small it gets at most, and the space under it. */
const COVER = { height: 96, least: 72, over: 16 } as const
/** The row of a panel's name under that head, as high as a button and the space over it. */
export const HEADING_ROW = 52
/** Between that head and the list where the head has the panel's name itself. */
export const UNDER_HEAD = 12
/** How much the words of the players grow with the text size. */
export const WORDS_MAX_SCALE = 1.4

/** The rows of the block, in points. The times lie over the foot of the track's touch area. */
export const ROW = {
  track: 44,
  times: 43,
  timesOver: 12,
  buttons: 48,
  /** The volume or the chapter's pill. One height, so that both players have one layout. */
  middle: 48,
  last: 44,
} as const

/**
 * Skip Ad, the one word in the last row, in a capsule that is no higher than the note above it. So
 * wide is the capsule with its words at their largest, and so wide is it for a finger at most.
 */
export const SKIP_AD = { height: 32, widest: 80, touch: 92 } as const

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
/** Over the picture, where the clock stands beside it and not over it. */
const TOP = 36
/** Between the picture and the date. */
const OVER_WORDS = 31
/** What stays free beside a fold that is bent. */
const OFF_FOLD = 24
/** Under the last row of an iPhone Duo. Its symbols stand 44 over the edge, as in Apple's player. */
const FOOT = 22
/** Higher than this is only the closed phone. Its camera is at the strip's top, over the clock. */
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

/** What is left for the list of a panel whose head has its name. */
export function listRoom(
  { top, width, height }: PlayerPlan["panel"],
  fontScale: number,
): ListRoom {
  const over = headHeight(fontScale) + UNDER_HEAD
  return { top: top + over, width, height: height - over }
}

const wordsHeight = (lines: number, fontScale: number) =>
  (LINE.date + LINE.title * lines + LINE.second) * wordScale(fontScale)

/** Everything under the words: track, times, buttons, middle and last row. */
const controlsHeight = (gaps: PlayerPlan["gaps"], middle: boolean) =>
  ROW.track +
  ROW.times -
  ROW.timesOver +
  gaps.buttons +
  ROW.buttons +
  (middle ? gaps.middle + ROW.middle : 0) +
  gaps.row +
  ROW.last

/** The room of a picture of this shape: a tall cover may be higher than a square one. */
function fit(shape: number, width: number, height: number) {
  const square = Math.min(width, height)
  if (shape >= 1) return { width: square, height: square / shape }
  const tall = Math.min(height, width / shape, square * 1.2)
  return { width: tall * shape, height: tall }
}

/** How high the cover over the words is, by what the page has left beside two lines of title. */
function coverHeight(spare: number) {
  // The block gives way by a quarter of it (see `drop`), so three quarters of it need the half that
  // is free over the block.
  const height = Math.floor((spare * 2) / 3) - COVER.over
  return height < COVER.least ? null : Math.min(COVER.height, height)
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
  const duo = strip !== null || fold !== null
  const bottom = duo
    ? FOOT
    : insets.bottom > 30
      ? insets.bottom + 12
      : Math.max(FOOT, insets.bottom)
  const tall = height >= TALL_FROM
  const base = tall
    ? { buttons: 0, middle: 20, row: 20 }
    : { buttons: 0, middle: 12, row: 10 }

  const top = strip !== null ? TOP : fold !== null ? 82 : insets.top + 24
  // Half folded, the picture lies over the fold and everything a finger has to hit under it.
  const bend = bent ? fold : null
  const foot = (gaps: PlayerPlan["gaps"]) =>
    height - bottom - controlsHeight(gaps, content.middle)
  const over = (gaps: PlayerPlan["gaps"], lines: number) =>
    foot(gaps) - wordsHeight(lines, fontScale)

  // What a long phone has left over goes between the rows, and the rest stays around the picture.
  // It is counted with two lines of title and a square picture, so that no button moves when the
  // title gets longer, and both players have theirs at the same places.
  const spare =
    over(base, 2) -
    (bend === null ? OVER_WORDS + top + blockWidth : bend + OFF_FOLD)
  const more = Math.min(16, Math.max(0, spare / 5))
  const gaps = {
    buttons: base.buttons + more,
    middle: base.middle + more,
    row: base.row + more,
  }
  const end =
    bend === null
      ? over(gaps, content.titleLines > 1 ? 2 : 1) - OVER_WORDS
      : bend - OFF_FOLD
  const area = end - top
  const size = fit(content.shape, blockWidth, area)
  return {
    beside: false,
    apart: bend !== null,
    picture:
      area < 96
        ? null
        : { x: left + blockWidth / 2, y: top + area / 2, ...size },
    cover: null,
    block: { left, width: blockWidth, bottom },
    gaps,
    titleLines: 2,
    panel: {
      left,
      top,
      width: blockWidth,
      height: (bend === null ? foot(gaps) : end) - top,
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
    : { buttons: 8, middle: 22, row: 22 }
  const controls = controlsHeight(gaps, content.middle)
  const titleLines = wordsHeight(2, fontScale) + controls > high + 32 ? 1 : 2
  const left = fold !== null ? fold + side : from + half + gap
  const words = wordsHeight(Math.min(titleLines, content.titleLines), fontScale)
  const total = words + controls
  const top = low ? 20 : side
  // A panel at the other side of the fold leaves the words without their picture, so it stands over
  // them there. The controls keep one place with a panel and without: with the cover they are as
  // far over the middle as they are under it alone.
  const over =
    fold !== null
      ? coverHeight(high - wordsHeight(2, fontScale) - controls)
      : null
  const drop = over !== null ? (over + COVER.over) / 4 : 0
  const bottom = Math.max(8, height - (middleY + drop + total / 2))
  const blockTop = height - bottom - total
  return {
    beside: true,
    apart: true,
    picture: { x: from + half / 2, y: middleY, ...size },
    cover:
      over !== null
        ? {
            left,
            top: blockTop - COVER.over - over,
            width: over * content.shape,
            height: over,
          }
        : null,
    block: { left, width: to - left, bottom },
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
    trackAt: (blockTop + words + ROW.track / 2) / height,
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

/** How wide a word in the last row is for a finger: the symbols beside it take 48 each. */
export function wordsRoom(width: number, count: number): number {
  const [first = 0, second = 0] = lastRowPlaces(width, count)
  return Math.min(SKIP_AD.touch, 2 * (second - first) - 48)
}

/** A title as it was drawn: in how many lines, and how long they are one after the other. */
export interface DrawnTitle {
  title: string
  fontScale: number
  /** The width it had. */
  room: number
  lines: number
  length: number
}

/** What is known of the title after it was drawn once more: as before, or `next`. */
export function drawnTitle(
  last: DrawnTitle | null,
  next: DrawnTitle,
): DrawnTitle {
  return last?.title === next.title &&
    last.fontScale === next.fontScale &&
    last.room === next.room &&
    last.lines === next.lines
    ? last
    : next
}

/**
 * How many lines the title takes in this width. React Native tells the lines of a text only when
 * they change, so after a fold nothing is told about a title that has one line in both widths. Its
 * length is known by then.
 */
export function titleLinesIn(
  title: string,
  room: number,
  fontScale: number,
  drawn: DrawnTitle | null,
): number {
  if (drawn?.title !== title || drawn.fontScale !== fontScale) {
    return titleLinesFor(title, room, fontScale)
  }
  if (drawn.room === room) return drawn.lines
  return drawn.length <= room ? 1 : 2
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
