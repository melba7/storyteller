// LOFI-FORK: what quiet things look like on any ground (see docs/POLISH-DESIGN.md, FORK.md).
//
// Measured in Apple Podcasts on Mo's iPhone Duo: on a page in a cover's colour everything quiet is
// that colour with the same step added to red, green and blue. White laid over it at some opacity
// would be grey; the step keeps the hue. Black is the case where the page is 0, 0, 0. So one row
// can be drawn on a black page and on a show's page by the same code: it asks `useTone()`
// (apple-look/Tone.tsx) for its colours.
import {
  blendOver,
  contrastBetween,
  luminanceOf,
} from "@/modules/podcasts/artworkTint"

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

/** The channels of a colour written "#rrggbb" or as `colorOf` writes it. */
const channelsOf = (color: string) =>
  (color.startsWith("#")
    ? [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
    : (color.match(/\d+/g) ?? []).map(Number)) as unknown as Rgb

/** The same colour as "#rrggbb", in which contrast is measured. */
export const colorHex = (color: string) =>
  `#${channelsOf(color)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")}`

/** The page's colour with the same step on red, green and blue. */
export const stepUp = (page: Rgb, by: number): Rgb =>
  page.map((value) => channel(value + by)) as unknown as Rgb

/** Small words need this much contrast, and a little room for colours that are cut to whole steps. */
const READABLE = 4.55

/** The first of the steps from 0 to 1 whose colour can be read, or the last one. */
function firstReadable(
  colorAt: (share: number) => string,
  beside: string,
): string {
  let color = colorAt(0)
  for (let share = 0.05; share < 1; share += 0.05) {
    if (contrastBetween(colorHex(color), colorHex(beside)) >= READABLE) break
    color = colorAt(share)
  }
  return color
}

/**
 * The colours on a dark page in a cover's colour. Its words are white. A big card is livelier than a
 * page: where words could not be read on it, the quiet ones are lighter and the pill is nearer to
 * the card.
 */
export function coverTone(page: Rgb): Tone {
  const white = "#ffffff"
  const words = (by: number) =>
    firstReadable(
      (share) => colorOf(stepUp(page, by + (255 - by) * share)),
      colorOf(page),
    )
  return {
    kind: "cover",
    page: colorOf(page),
    ink: white,
    quiet: words(STEP.quiet),
    facts: words(STEP.facts),
    line: colorOf(stepUp(page, STEP.line)),
    pill: firstReadable(
      (share) => colorOf(stepUp(page, STEP.pill * (1 - share))),
      white,
    ),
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
  const [page, card] = [channelsOf(sheet), channelsOf(group)]
  const dark = page[0] + page[1] + page[2] < 384
  return colorOf(
    dark ? stepUp(card, STEP.sheetPill) : stepUp(page, -STEP.sheetPill),
  )
}

/** What a choice between a few words is drawn with (apple-look/Segments.tsx). */
export interface Choice {
  /** The capsule, and the words in it that are not chosen. */
  track: string
  word: string
  /** The part that is chosen, and the word on it. */
  part: string
  ink: string
  /** Under a white part. On a dark page the part is lighter than all around it and needs none. */
  shadow?: string
}

/** From the track to iOS's chosen part: 99, 99, 102 on black. */
const CHOSEN: Rgb = [71, 71, 72]

/**
 * A choice on this ground. In the dark the chosen part has iOS's own colour, which on a coloured
 * page or theme is the same step on the ground's colour, or a smaller one where the word on it
 * could not be read. In the light it is white, or a theme's lightest ground.
 */
export function choiceOn({
  page,
  card,
  pill,
  ink,
  quiet,
}: Pick<Tone, "page" | "card" | "pill" | "ink" | "quiet">): Choice {
  const light = (color: string) => luminanceOf(colorHex(color))
  const wordOn = (track: string) =>
    firstReadable(
      (share) =>
        share === 0 ? quiet : blendOver(colorHex(ink), colorHex(quiet), share),
      track,
    )
  if (light(page) > light(ink)) {
    return {
      track: pill,
      word: wordOn(pill),
      part: light(page) > light(card) ? page : card,
      ink,
      shadow: "0px 1px 5px rgba(0, 0, 0, 0.16)",
    }
  }
  const part = firstReadable(
    (share) =>
      colorOf(
        channelsOf(card).map(
          (value, at) => value + CHOSEN[at]! * (1 - share),
        ) as unknown as Rgb,
      ),
    ink,
  )
  return { track: card, word: wordOn(card), part, ink }
}
