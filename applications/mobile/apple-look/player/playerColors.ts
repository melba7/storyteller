// LOFI-FORK: the colours of both players (see docs/POLISH-DESIGN.md, FORK.md).
//
// The ground is the cover's colour, darker towards the bottom, and everything quiet on it is that
// colour with the same step on red, green and blue (apple-look/tone.ts). Words are always white.
// Pure, and in "#rrggbb", which the native parts (the volume, the symbols) ask for.
import { coverPalette } from "@/apple-look/coverPalette"
import { type Rgb, STEP, stepUp } from "@/apple-look/tone"
import { type CoverColors } from "@/apple-look/useCoverColors"
import { type SheetColors } from "@/modules/podcasts/playerSheet"

export interface PlayerColors extends SheetColors {
  /** The ground's colour at each of `STOPS`, from the top of the glass to its bottom. */
  ground: readonly [Rgb, Rgb, Rgb, Rgb]
  /** The part of a track that is on the phone already but not heard. */
  loaded: string
}

/** The steps of the player that no other page has. */
const PLAYER_STEP = {
  /** The part of a track that is still to come, and a pill. */
  rest: 46,
  /** What was loaded already. */
  loaded: 72,
} as const

/** How far down the glass each colour of the ground stands. */
const STOPS = [0, 0.45, 0.75, 1] as const
/** How much of the deep colour is in it there, for a cover that is not measured yet. */
const DEEP = [0, 0.22, 0.68, 1] as const

export function hexOf(color: Rgb): string {
  const part = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, "0")
  return `#${part(color[0])}${part(color[1])}${part(color[2])}`
}

const between = (from: Rgb, to: Rgb, share: number): Rgb => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
]

export function playerColors(cover: CoverColors | null): PlayerColors {
  // A cover without a colour, or one that is not known yet, is grey.
  const { page, deep, player } = cover ?? coverPalette([0, 0, 0])
  const [first, second, third, last] = DEEP
  const mixed = (share: number) => between(page, deep, share)
  const ground = player ?? [
    mixed(first),
    mixed(second),
    mixed(third),
    mixed(last),
  ]
  // The top is the lightest part of the ground: what can be read there can be read everywhere.
  const quiet = hexOf(stepUp(ground[0], STEP.player))
  return {
    ground,
    top: hexOf(ground[0]),
    mid: groundAt({ ground }, 0.66),
    bottom: hexOf(ground[3]),
    ink: "#ffffff",
    tint: quiet,
    muted: quiet,
    fill: quiet,
    rest: hexOf(stepUp(page, PLAYER_STEP.rest)),
    loaded: hexOf(stepUp(page, PLAYER_STEP.loaded)),
    quiet: hexOf(stepUp(ground[0], STEP.quiet)),
  }
}

function rgbAt({ ground }: Pick<PlayerColors, "ground">, at: number): Rgb {
  const place = Math.min(1, Math.max(0, at))
  const next = Math.max(
    1,
    STOPS.findIndex((stop) => place <= stop),
  )
  const [from, to] = [STOPS[next - 1] ?? 0, STOPS[next] ?? 1]
  return between(
    ground[next - 1] ?? ground[0],
    ground[next] ?? ground[3],
    (place - from) / (to - from),
  )
}

/** The ground's own colour at a height of the glass, 0 at its top and 1 at its bottom. */
export const groundAt = (
  colors: Pick<PlayerColors, "ground">,
  at: number,
): string => hexOf(rgbAt(colors, at))

/** The whole ground, for `backgroundImage`. */
export function groundImage({ ground }: Pick<PlayerColors, "ground">): string {
  const stops = STOPS.map(
    (at, index) => `${hexOf(ground[index] ?? ground[0])} ${at * 100}%`,
  )
  return `linear-gradient(180deg, ${stops.join(", ")})`
}

/** Ads on the track, and Skip Ad while one is being played. The ground is dark in light mode too. */
export const AD_COLOR = "#ffd166"
export const AD_FAINT = "#ffd16680"
/** The words on something filled with `AD_COLOR`. */
export const ON_AD = "#1c1400"

/**
 * A pill or a card on the ground, such as the one with the chapter that plays. `at` is the height of
 * the glass where it stands: further down the ground is darker, and so is what lies on it.
 */
export const pillColor = (colors: Pick<PlayerColors, "ground">, at = 0) =>
  hexOf(stepUp(rgbAt(colors, at), STEP.card))

/**
 * A quiet capsule on the ground, such as Skip Ad while no ad plays: 12 % of the ink. The words on it
 * are `quiet`, because `tint` is too dark there on some covers.
 */
export const quietFill = ({ ink }: Pick<PlayerColors, "ink">) => `${ink}1f`
