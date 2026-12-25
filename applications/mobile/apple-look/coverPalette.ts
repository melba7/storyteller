// LOFI-FORK: the colours a page takes from a cover (see docs/POLISH-DESIGN.md, section 3, FORK.md).
//
// Measured in Apple Podcasts on real shows. A page keeps the hue of the cover's main colour and is
// dark enough for white words. A card is livelier. All sums are done in OKLab, where the same
// lightness looks as light in every hue. The main colour itself comes from the phone's own code
// (modules/podcasts/ios/CoverMainColor.swift).
import { contrastBetween, luminanceOf } from "@/modules/podcasts/artworkTint"

import { type Rgb, stepUp } from "./tone"

/**
 * Lightness (0 to 1), chroma and hue (0 to 360). A chroma of 0 is a cover without a colour. Then the
 * lightness of the cover's edge, when it was measured.
 */
export type MainColor = readonly [
  lightness: number,
  chroma: number,
  hue: number,
  edge?: number,
]

export interface CoverColors {
  /** A show's or a book's page. Dark enough for white words. */
  page: Rgb
  /** The bottom of a player whose top is `page`. */
  deep: Rgb
  /** A big card, livelier than a page. */
  card: Rgb
  /**
   * The player's own ground from its top to its bottom, a hair lighter than a page at the top. The
   * stops stand at 0, 45, 75 and 100 percent of the height.
   */
  player?: readonly [top: Rgb, middle: Rgb, low: Rgb, bottom: Rgb]
}

/** Below this chroma a cover counts as black, white or grey. */
const COLOURLESS = 0.02

const PLAIN: CoverColors = {
  page: [48, 48, 48],
  deep: [22, 22, 22],
  card: [28, 28, 30],
  player: [
    [64, 64, 64],
    [54, 54, 54],
    [41, 41, 41],
    [30, 30, 30],
  ],
}

/** The player's lightness and chroma at each stop, as shares of the lightness at its top. */
const PLAYER = { lightness: 0.39, chroma: 0.083 }
const STOPS = [
  { lightness: 1, chroma: 1 },
  { lightness: 0.9, chroma: 0.95 },
  { lightness: 0.73, chroma: 0.72 },
  { lightness: 0.6, chroma: 0.36 },
] as const

/** An OKLCH colour as red, green and blue. What a screen can't show is cut off, as Apple does. */
export function rgbOf(lightness: number, chroma: number, hue: number): Rgb {
  const angle = (hue * Math.PI) / 180
  const a = chroma * Math.cos(angle)
  const b = chroma * Math.sin(angle)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const channel = (value: number) => {
    const unit = Math.min(1, Math.max(0, value))
    return Math.round(
      255 *
        (unit <= 0.0031308 ? 12.92 * unit : 1.055 * unit ** (1 / 2.4) - 0.055),
    )
  }
  return [
    channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** All colours of a cover whose main colour is known. */
export function coverPalette([lightness, chroma, hue]: MainColor): CoverColors {
  if (chroma < COLOURLESS) return PLAIN
  const page = Math.min(0.3, Math.max(0.2, lightness))
  const top = Math.min(PLAYER.lightness, Math.max(0.26, lightness))
  const stop = (at: 0 | 1 | 2 | 3) =>
    rgbOf(
      top * STOPS[at].lightness,
      Math.min(chroma, PLAYER.chroma) * STOPS[at].chroma,
      hue,
    )
  return {
    page: rgbOf(page, Math.min(chroma, 0.125), hue),
    deep: rgbOf(page * 0.62, Math.min(chroma, 0.045), hue),
    card:
      chroma < 0.05
        ? rgbOf(Math.min(lightness, 0.43), Math.min(chroma, 0.017), hue)
        : rgbOf(Math.min(lightness, 0.46), Math.min(chroma, 0.2), hue),
    player: [stop(0), stop(1), stop(2), stop(3)],
  }
}

/** Small words need this much contrast. */
const WORDS = 4.5

const hexOf = (color: Rgb) =>
  `#${color.map((part) => part.toString(16).padStart(2, "0")).join("")}`

/**
 * Quiet words on a card: its own colour, `by` lighter on every channel, as Apple's are. A card is
 * livelier than a page, and on a strong red or purple such words can't be read, so there the step
 * grows until they can.
 */
export function quietOnCard(card: Rgb, by: number): Rgb {
  for (let step = by; step < 255; step += 3) {
    const ink = stepUp(card, step)
    if (contrastBetween(hexOf(ink), hexOf(card)) >= WORDS) return ink
  }
  return stepUp(card, 255)
}

/**
 * What goes for the main colour while only the average of the picture is known ("#rrggbb"). An
 * average is always greyer than the picture looks, so its colour is made stronger.
 */
export function mainOfAverage(average: string): MainColor | null {
  if (!/^#[0-9a-f]{6}$/i.test(average)) return null
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const unit = parseInt(average.slice(at, at + 2), 16) / 255
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  )
  const m = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  )
  const s = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  )
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const chroma = Math.hypot(a, b)
  if (chroma < COLOURLESS) return [lightness, 0, 0]
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  const stronger = Math.min(0.13, Math.max(0.07, chroma * 1.4))
  return [lightness, Math.max(chroma, stronger), hue]
}

/**
 * Whether a cover with this edge would run into the page it lies on ("#rrggbb"), such as a black
 * cover on black. It then gets a hairline. No other cover has a frame.
 */
export function needsHairline(edge: number, page: string): boolean {
  // The cube of OKLab's lightness is about how much light a grey gives
  const light = [edge ** 3, luminanceOf(page)]
  return (Math.max(...light) + 0.05) / (Math.min(...light) + 0.05) < 1.25
}
