// LOFI-FORK: the podcasts section's player screen (see FORK.md).
//
// The player's sizes that depend on the room it gets: how the artwork is drawn, the gutters, the
// drag rows' height under large text and the two rows that are too wide on a 320 pt screen. Pure,
// and based only on measured sizes, so it holds on any phone, in landscape and on the iPhone Duo
// folded or open. Whether the artwork stands beside the controls is the Books player's rule too:
// `coverBeside` in apple-look/sheetFrame.ts.

/** Under this much room above the controls (large text, a folded Duo) the artwork is left out. */
export const MIN_ART_AREA = 100
/** A sheet this much wider than the room above its controls shows the artwork as a square. */
const WIDE_RATIO = 0.75
/** The least room a panel gets: its title and a row and a half. Large text left it none. */
const MIN_PANEL_AREA = 140
/** Under this sheet height the controls make room for an open panel. */
const PANEL_SHEET = 720

/** How much the title, the show, the times and the chapter grow with the text, as in the Books player. */
export const PLAYER_WORDS_MAX_SCALE = 1.4

/** How much the panels' rows and the lines around them grow with the text: up to 1.5 times. */
function wordScale(fontScale: number): number {
  return Math.min(1.5, Math.max(1, fontScale))
}

/** The least room a panel gets for the text size. */
export function minPanelArea(fontScale: number): number {
  return Math.ceil(MIN_PANEL_AREA * wordScale(fontScale))
}

/**
 * Whether the controls give up the lines that matter least while a panel (the queue, the
 * chapters, the notes or the bookmarks) is open. The folded iPhone Duo's sheet, 670 pt tall,
 * left a panel about 133 pt: its title and one row. With very large text a normal phone's did too.
 */
export function panelNeedsRoom(
  sheetHeight: number,
  panelOpen: boolean,
  fontScale: number,
): boolean {
  return (
    panelOpen &&
    sheetHeight > 0 &&
    sheetHeight < PANEL_SHEET * wordScale(fontScale)
  )
}

/** The widths of the two columns of a split sheet, shared as in the Books player. */
export function splitWidths(sheetWidth: number): {
  area: number
  controls: number
} {
  const area = Math.floor(sheetWidth * 0.44)
  return { area, controls: sheetWidth - area }
}

/**
 * The room of the artwork (or a panel) and of the controls: beside each other, or one above the
 * other. Both say their size and never a flex basis, which `flex-1` has too. React Native keeps the
 * basis a view had before the direction turned, and the sheet is a column until it is measured: on
 * a phone on its side the controls then lay over the artwork and half of the sheet stayed empty.
 */
export function sheetHalves(split: boolean, sheetWidth: number) {
  const { area, controls } = splitWidths(sheetWidth)
  return split
    ? {
        area: { width: area, flexGrow: 0, flexShrink: 0 },
        controls: { width: controls, flexGrow: 0, flexShrink: 0 },
      }
    : {
        area: { height: 0, flexGrow: 1, flexShrink: 1 },
        controls: { flexGrow: 0, flexShrink: 1 },
      }
}

export type ArtworkPlan =
  | { kind: "hidden" }
  /** As wide as the sheet, cut off at `height`, fading into the sheet. */
  | { kind: "edge"; height: number }
  /** A centred rounded square inside the free `height`, with no fade. */
  | { kind: "contained"; height: number }

/**
 * How to draw the artwork. `areaHeight` is the measured room above the controls, or null until
 * it is measured (then the artwork is as tall as it can be, so it doesn't jump).
 */
export function artworkPlan(input: {
  sheetWidth: number
  areaWidth: number
  areaHeight: number | null
  grabber: number
  minArea: number
  sideBySide: boolean
}): ArtworkPlan {
  const { sheetWidth, areaHeight, grabber, minArea } = input
  if (areaHeight === null) {
    return input.sideBySide
      ? { kind: "contained", height: 0 }
      : { kind: "edge", height: sheetWidth }
  }
  if (areaHeight < minArea) return { kind: "hidden" }
  if (input.sideBySide || areaHeight + grabber < sheetWidth * WIDE_RATIO) {
    return { kind: "contained", height: areaHeight }
  }
  return { kind: "edge", height: Math.min(sheetWidth, areaHeight + grabber) }
}

/** The space left and right of the panels (area) and of the controls, clear of the safe-area insets. */
export function sheetGutters(input: {
  side: number
  insets: { left: number; right: number }
  sideBySide: boolean
}) {
  const left = Math.max(input.side, input.insets.left)
  const right = Math.max(input.side, input.insets.right)
  const inner = input.side / 2
  return input.sideBySide
    ? {
        areaLeft: left,
        areaRight: inner,
        controlsLeft: inner,
        controlsRight: right,
      }
    : {
        areaLeft: left,
        areaRight: right,
        controlsLeft: left,
        controlsRight: right,
      }
}

/**
 * The room a centred artwork leaves at its left and right: over the controls theirs, so it stands
 * in the middle above them beside a closed Duo's strip too; beside the controls what iOS keeps
 * there (the notch), or as much as the controls leave at their left.
 */
export function artworkSides(input: {
  insets: { left: number; right: number }
  gutters: { controlsLeft: number; controlsRight: number }
  sideBySide: boolean
}): { left: number; right: number } {
  return input.sideBySide
    ? {
        left: Math.max(input.gutters.controlsLeft, input.insets.left),
        right: 0,
      }
    : { left: input.gutters.controlsLeft, right: input.gutters.controlsRight }
}

/** A drag row's height for the text size: it grows with large text, up to 1.5 times. */
export function rowHeightFor(base: number, fontScale: number): number {
  return Math.ceil(base * wordScale(fontScale))
}

/** The play button and the skip buttons are as big as the Books player's. */
const TRANSPORT = { play: 72, skip: 56, side: 48 }
const TRANSPORT_MIN = { play: 64, skip: 48, side: 44 }

/**
 * The transport row's box sizes for the width it has. The full sizes (280 pt in all) when they
 * fit; on a narrower row the play box shrinks first, then the skip boxes, then the two outer
 * ones, so the row is never wider than the screen. A `low` row has the smaller play button.
 */
export function transportSizes(available: number | null, low = false) {
  const sizes = { ...TRANSPORT, ...(low ? { play: TRANSPORT_MIN.play } : {}) }
  if (available === null) return sizes
  const total = () => sizes.play + sizes.skip * 2 + sizes.side * 2
  for (const key of ["play", "skip", "side"] as const) {
    const over = total() - available
    if (over <= 0) break
    const cut = key === "play" ? over : Math.ceil(over / 2)
    sizes[key] = Math.max(TRANSPORT_MIN[key], sizes[key] - cut)
  }
  return sizes
}

/** How big the play or pause symbol is drawn in its touch box: 46 pt in the full 72 pt box. */
export function playGlyph(box: number): number {
  return Math.round(box * 0.64)
}

/** The small artwork in the header over an open panel, and its corner. */
export const HEADER_ART = 44
export const HEADER_ART_RADIUS = 6
/** The room under that header. */
export const HEADER_GAP = 8
/** The least space left of the header where the close button stands in the corner (low window). */
export const HEADER_LOW_LEFT = 56

/** The header's row: its two lines of text grow with the text size, the artwork does not. */
export function headerRowHeight(fontScale: number): number {
  const scale = Math.min(PLAYER_WORDS_MAX_SCALE, Math.max(1, fontScale))
  return Math.ceil(HEADER_ART * scale)
}

export type Rect = { x: number; y: number; width: number; height: number }

/**
 * Where the big artwork is drawn on the sheet, for a plan that shows it. `area` is the box it may
 * use: `width` wide and, for a contained square, `height` high from `top`, between the `sides`.
 * Null when there is no artwork to draw.
 */
export function artworkRect(
  plan: ArtworkPlan,
  area: {
    width: number
    top: number
    sides: { left: number; right: number }
  },
): Rect | null {
  if (plan.kind === "hidden") return null
  if (plan.kind === "edge") {
    return { x: 0, y: 0, width: area.width, height: plan.height }
  }
  const room = area.width - area.sides.left - area.sides.right
  const side = Math.floor(Math.min(room, plan.height) - 16)
  if (side <= 0) return null
  return {
    x: area.sides.left + (room - side) / 2,
    y: area.top + (plan.height - side) / 2,
    width: side,
    height: side,
  }
}

/**
 * The move and scale that bring the big artwork to the header's thumbnail, whose top left corner
 * is at `to`. React Native scales about the middle, so the move is from middle to middle.
 */
export function artworkMorph(from: Rect, to: { x: number; y: number }) {
  return {
    translateX: to.x + HEADER_ART / 2 - (from.x + from.width / 2),
    translateY: to.y + HEADER_ART / 2 - (from.y + from.height / 2),
    scale: from.width > 0 ? HEADER_ART / from.width : 1,
  }
}

/** The gap between the episode page's round buttons (48 pt): 16, or less if the row is narrow. */
export function actionGap(available: number | null, count: number): number {
  if (available === null || count < 2) return 16
  const room = Math.floor((available - count * 48) / (count - 1))
  return Math.max(4, Math.min(16, room))
}

/** Every orientation, for the modals: React Native's Modal allows only portrait on iOS without it. */
export const ALL_ORIENTATIONS: (
  | "portrait"
  | "portrait-upside-down"
  | "landscape"
  | "landscape-left"
  | "landscape-right"
)[] = [
  "portrait",
  "portrait-upside-down",
  "landscape",
  "landscape-left",
  "landscape-right",
]
