// LOFI-FORK: the podcasts section's start (see FORK.md).
//
// Reads what Podcasts' first screen shows while the app is still starting (the splash, the
// fonts, the Books screen underneath), so the screen draws the saved shows and episodes at
// once instead of loading them one after another. The answers are kept by libraryQuery.ts.
// Not imported by any test, because it opens the phone's database.
import { listShowActivity, listShows } from "./db"
import { listShowDates, listShowPlays, listUpNextShelf } from "./dbHome"
import { listLatest } from "./dbRooms"
import { LIBRARY_KEYS, rememberRead } from "./libraryQuery"

const READS: [string, () => Promise<unknown>][] = [
  [LIBRARY_KEYS.shows, listShows],
  [LIBRARY_KEYS.upNextShelf, listUpNextShelf],
  [LIBRARY_KEYS.latest, listLatest],
  [LIBRARY_KEYS.showActivity, listShowActivity],
  [LIBRARY_KEYS.showPlays, listShowPlays],
  [LIBRARY_KEYS.showDates, listShowDates],
]

/** Reads them all; one that fails is left for its screen to read and report. */
export async function warmUp(): Promise<void> {
  for (const [key, load] of READS) {
    try {
      rememberRead(key, await load())
    } catch (cause) {
      console.warn(`Couldn't read ${key} ahead`, cause)
    }
  }
}
