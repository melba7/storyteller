// LOFI-FORK: the colours a page takes from a cover (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useMemo, useSyncExternalStore } from "react"

import { coverMemory, measureCover, showPicture } from "./coverMain"
import {
  type CoverColors,
  type MainColor,
  coverPalette,
  mainOfAverage,
} from "./coverPalette"

export type { CoverColors } from "./coverPalette"

/** The main colour of a cover that was measured already, now or when that is done. */
export function useMainColor(cover: string | null): MainColor | undefined {
  return useSyncExternalStore(coverMemory.subscribe, () =>
    cover === null ? undefined : coverMemory.get(cover),
  )
}

/**
 * The colours of a cover, or null until they are known (the page then has the app's own colour).
 * `picture` is the cover's address, `saved` the average colour the library keeps for it, which
 * stands in until the picture is measured. Shows that Mo follows are measured ahead of time
 * (measureAhead.ts), so their pages have the right colour in the first frame.
 */
export function useCoverColors(
  picture: string | null | undefined,
  saved?: string | null,
): CoverColors | null {
  const main = useMainColor(picture ?? null)
  const missing = !!picture && main === undefined
  useEffect(() => {
    if (missing) void measureCover(picture, () => showPicture(picture))
  }, [missing, picture])
  return useMemo(() => {
    if (main) return coverPalette(main)
    const average = picture && saved ? mainOfAverage(saved) : null
    return average && coverPalette(average)
  }, [main, picture, saved])
}
