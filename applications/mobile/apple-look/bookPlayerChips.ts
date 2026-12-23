// LOFI-FORK: the words and the colour of the Books player (see FORK.md).
import { blendOver, contrastBetween } from "@/modules/podcasts/artworkTint"

/** The player's colours, as a chip needs them. */
export type ChipColors = {
  /** The player's text colour. */
  ink: string
  /** A chip's background while it is off. */
  rest: string
  /** The player's own colour: the words on a chip that is on. */
  sheet: string
}

/** "CHAPTER 12 OF 30", or null unless the place and the count are both known. */
export function chapterCount(index: number, total: number): string | null {
  if (index < 0 || index >= total) return null
  return `CHAPTER ${index + 1} OF ${total}`
}

export function soundsLabel(on: boolean) {
  return on ? "Sounds on" : "Sounds off"
}

export function speedText(rate: number) {
  return `${rate}×`
}

type Named = readonly { name: string }[]

/** "Author · read by Narrator", with whichever of the two is known. */
export function bookByline(authors: Named, narrators: Named) {
  const written = authors.map(({ name }) => name).join(", ")
  const read = narrators.map(({ name }) => name).join(", ")
  if (!read) return written
  return written ? `${written} · read by ${read}` : `Read by ${read}`
}

/** White words, also the softer ones, read well from this contrast on. */
const MIN_CONTRAST = 7

/**
 * The player's background for a cover's "#rrggbb" colour: the colour at half its brightness,
 * and darker still when the cover is so light that white words would be hard to read.
 */
export function playerShade(cover: string): string {
  let shade = blendOver("#000000", cover, 0.5)
  while (contrastBetween(shade, "#ffffff") < MIN_CONTRAST) {
    shade = blendOver("#000000", shade, 0.1)
  }
  return shade
}
