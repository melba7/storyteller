import { positionToPageCount } from "@/links"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"

/** The page of a chapter that a place is on, counted the way the small player
 * in the reader counts it, or null when the phone's list of places does not
 * have the chapter. The list holds where each stretch of text starts, so a
 * place after the last of them is on the last page. */
export function chapterPage(
  chapterPlaces: ReadiumLocator[],
  progression: number,
): number | null {
  if (!chapterPlaces.length) return null

  const index = chapterPlaces.findIndex(
    (place) => (place.locations?.progression ?? 0) >= progression,
  )
  return positionToPageCount(index === -1 ? chapterPlaces.length : index + 1)
}
