// LOFI-FORK: the colours of both players (see docs/POLISH-DESIGN.md, FORK.md).
//
// The ground is the cover's colour, darker towards the bottom, and everything quiet on it is that
// colour with the same step on red, green and blue (apple-look/tone.ts). Words are always white.
// Pure, and in "#rrggbb", which the native parts (the volume, the symbols) ask for.
import { type SheetColors } from "@/modules/podcasts/playerSheet"

import { type Rgb, STEP, stepUp } from "@/apple-look/tone"
import { type CoverColors } from "@/apple-look/useCoverColors"

export interface PlayerColors extends SheetColors {
  /** The page's colour as numbers, for `ToneProvider`. */
  page: Rgb
  deep: Rgb
}

/** A cover without a colour, or one that is not known yet. */
const PLAIN: Pick<CoverColors, "page" | "deep"> = {
  page: [48, 48, 48],
  deep: [22, 22, 22],
}

/** The steps of the player that no other page has. */
const PLAYER_STEP = {
  /** The part of a track that is still to come, and a pill. */
  rest: 46,
  /** What was loaded already. */
  loaded: 72,
} as const

/** How far down the glass each colour of the ground stands, and how much of the deep one is in it. */
const GROUND = [
  [0, 0],
  [0.45, 0.22],
  [0.75, 0.68],
  [1, 1],
] as const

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
  const { page, deep } = cover ?? PLAIN
  const quiet = hexOf(stepUp(page, STEP.player))
  return {
    page,
    deep,
    top: hexOf(page),
    mid: hexOf(between(page, deep, 0.5)),
    bottom: hexOf(deep),
    ink: "#ffffff",
    tint: quiet,
    muted: quiet,
    fill: quiet,
    rest: hexOf(stepUp(page, PLAYER_STEP.rest)),
    quiet: hexOf(stepUp(page, STEP.quiet)),
  }
}

/** The part of a track that is on the phone already but not heard. */
export const loadedColor = ({ page }: PlayerColors) =>
  hexOf(stepUp(page, PLAYER_STEP.loaded))

/** The ground's own colour at a height of the glass, 0 at its top and 1 at its bottom. */
export function groundAt({ page, deep }: PlayerColors, at: number): string {
  const place = Math.min(1, Math.max(0, at))
  let [fromAt, fromShare] = GROUND[0] as readonly [number, number]
  for (const [stop, share] of GROUND) {
    if (place <= stop) {
      const part = stop === fromAt ? 0 : (place - fromAt) / (stop - fromAt)
      return hexOf(between(page, deep, fromShare + (share - fromShare) * part))
    }
    fromAt = stop
    fromShare = share
  }
  return hexOf(deep)
}

/** The whole ground, for `backgroundImage`. */
export function groundImage({ page, deep }: PlayerColors): string {
  const stops = GROUND.map(
    ([at, share]) => `${hexOf(between(page, deep, share))} ${at * 100}%`,
  )
  return `linear-gradient(180deg, ${stops.join(", ")})`
}

/** Ads on the track, and Skip Ad while one is being played. The ground is dark in light mode too. */
export const AD_COLOR = "#ffd166"
export const AD_FAINT = "#ffd16680"
/** The words on something filled with `AD_COLOR`. */
export const ON_AD = "#1c1400"

/** A pill or a card on the ground, such as the one with the chapter that plays. */
export const pillColor = ({ page }: PlayerColors) =>
  hexOf(stepUp(page, STEP.card))
