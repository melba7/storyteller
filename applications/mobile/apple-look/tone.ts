// LOFI-FORK: what quiet things look like on any ground (see docs/POLISH-DESIGN.md, FORK.md).
//
// Measured in Apple Podcasts on Mo's iPhone Duo: on a page in a cover's colour everything quiet is
// that colour with the same step added to red, green and blue. White laid over it at some opacity
// would be grey; the step keeps the hue. Black is the case where the page is 0, 0, 0. So one row
// can be drawn on a black page and on a show's page by the same code: it asks `useTone()`
// (apple-look/Tone.tsx) for its colours.

export type Rgb = readonly [red: number, green: number, blue: number]

/** What is added to each channel of the page's colour. */
export const STEP = {
  /** A note, a group. */
  card: 24,
  /** The line between two rows. */
  line: 43,
  /** A small pill, a quiet round button, the empty part of a track. */
  pill: 45,
  /** Quiet words and symbols in a player. */
  player: 115,
  /** The date on a big card. */
  cardDate: 138,
  /** Quiet words, chevrons, dots, small symbols. */
  quiet: 141,
  /** The line of facts on a show's or a book's page. */
  facts: 152,
  /** A pill on a sheet, away from the sheet's groups. */
  sheetPill: 14,
} as const

/** What a row, a pill, a line or a note is drawn with. All are colours for a style. */
export interface Tone {
  /** "theme" on the app's own page (black, white or a theme), "cover" on a page in a cover's colour. */
  kind: "theme" | "cover"
  /** The ground itself. */
  page: string
  /** Words. */
  ink: string
  /** Quiet words and symbols. */
  quiet: string
  /** The line of facts. */
  facts: string
  /** Lines between rows. */
  line: string
  /** A small pill and a quiet round button, with the words and symbols on them. */
  pill: string
  pillInk: string
  /** A note or a group on the page. */
  card: string
  /** Words and symbols that can be tapped. */
  accent: string
}

const channel = (value: number) => Math.round(Math.min(255, Math.max(0, value)))

/** A colour for a style: "rgb(1, 49, 98)". */
export const colorOf = ([red, green, blue]: Rgb) =>
  `rgb(${channel(red)}, ${channel(green)}, ${channel(blue)})`

/** The page's colour with the same step on red, green and blue. */
export const stepUp = (page: Rgb, by: number): Rgb =>
  page.map((value) => channel(value + by)) as unknown as Rgb

/** The colours on a dark page in a cover's colour. Its words are white. */
export function coverTone(page: Rgb): Tone {
  const white = "#ffffff"
  return {
    kind: "cover",
    page: colorOf(page),
    ink: white,
    quiet: colorOf(stepUp(page, STEP.quiet)),
    facts: colorOf(stepUp(page, STEP.facts)),
    line: colorOf(stepUp(page, STEP.line)),
    pill: colorOf(stepUp(page, STEP.pill)),
    pillInk: white,
    card: colorOf(stepUp(page, STEP.card)),
    accent: white,
  }
}

/**
 * A pill on a sheet. The app's own pill has the colour of a sheet's groups there and could not be
 * seen, so this one is a step away from the sheet and from its groups. Both are "#rrggbb".
 */
export function sheetPill(sheet: string, group: string): string {
  const [page, card] = [sheet, group].map((color) =>
    [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)),
  ) as unknown as [Rgb, Rgb]
  const dark = page[0] + page[1] + page[2] < 384
  return colorOf(
    dark ? stepUp(card, STEP.sheetPill) : stepUp(page, -STEP.sheetPill),
  )
}
