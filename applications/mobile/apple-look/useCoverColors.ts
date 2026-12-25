// LOFI-FORK: the colours a page takes from a cover (see docs/POLISH-DESIGN.md, FORK.md).
import { useMemo } from "react"

import { gradientEnds } from "@/modules/podcasts/artworkTint"

import { type Rgb } from "./tone"

export interface CoverColors {
  /** A show's or a book's page, and the player's top. Dark enough for white words. */
  page: Rgb
  /** The player's bottom. */
  deep: Rgb
  /** A big card, livelier than a page. */
  card: Rgb
}

const parse = (color: string): Rgb => {
  const part = (from: number) => parseInt(color.slice(from, from + 2), 16)
  return [part(1), part(3), part(5)]
}

/**
 * The colours of a cover, or null until they are known (the page then has the app's own colour).
 * `picture` is the cover's address, `saved` the average colour the library keeps for it, which
 * stands in until the picture is measured.
 */
export function useCoverColors(
  picture: string | null | undefined,
  saved?: string | null,
): CoverColors | null {
  return useMemo(() => {
    if (!picture || !saved) return null
    const [top, bottom] = gradientEnds(saved)
    return { page: parse(top), deep: parse(bottom), card: parse(top) }
  }, [picture, saved])
}
