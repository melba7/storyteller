// LOFI-FORK: the podcasts section's start (see FORK.md).
//
// Reads what Podcasts' first screen shows while the app is still starting (the splash, the
// fonts, the Books screen underneath), so the screen draws the saved shows and episodes at
// once instead of loading them one after another. The answers are kept by libraryQuery.ts.
// Not imported by any test, because it opens the phone's database.
import AsyncStorage from "@react-native-async-storage/async-storage"

import { warmCharts } from "./chartWarm"
import { listShowActivity, listShows } from "./db"
import { listStarred } from "./dbEpisodes"
import { cacheGet, cachePut } from "./dbFeeds"
import { listShowDates, listShowPlays, listUpNextShelf } from "./dbHome"
import { itemCounts, listPlaylists, smartCounts } from "./dbPlaylists"
import { listLatest, listRecentShows } from "./dbRooms"
import { LIBRARY_KEYS, rememberRead, smartCountsKey } from "./libraryQuery"
import { warmLibraryView } from "./libraryViewStore"
import { themeStore } from "./themeInstance"

/**
 * The shows, and, as soon as they are there, the saved charts New and Home ask for (which
 * charts come first follows the shows). The shows are kept first so they never wait for the
 * charts.
 */
async function listShowsThenCharts() {
  const shows = await listShows()
  rememberRead(LIBRARY_KEYS.shows, shows)
  void warmCharts(shows, { cacheGet, cachePut }).catch((cause: unknown) =>
    console.warn("Couldn't read the charts ahead", cause),
  )
  return shows
}

/**
 * The playlists, and, as soon as they are there, how many episodes each smart playlist takes (its
 * row in the Library says so). The playlists are kept first so they never wait for the counts.
 */
async function listPlaylistsThenCounts() {
  const playlists = await listPlaylists()
  rememberRead(LIBRARY_KEYS.playlists, playlists)
  const smart = playlists.filter(({ kind }) => kind === "smart")
  smartCounts(smart).then(
    (counts) => rememberRead(smartCountsKey(smart), counts),
    (cause: unknown) =>
      console.warn("Couldn't count the playlists ahead", cause),
  )
  return playlists
}

/**
 * What the first screens show, in the order in which they are seen: the file answers one read after
 * the other. The app opens on New. Home's Up Next and Saved come last, because each looks at every
 * episode.
 */
const READS: [string, () => Promise<unknown>][] = [
  [LIBRARY_KEYS.shows, listShowsThenCharts],
  [LIBRARY_KEYS.latest, listLatest],
  [LIBRARY_KEYS.showActivity, listShowActivity],
  [LIBRARY_KEYS.playlists, listPlaylistsThenCounts],
  [LIBRARY_KEYS.playlistItemCounts, itemCounts],
  [LIBRARY_KEYS.recentShows, listRecentShows],
  [LIBRARY_KEYS.showPlays, listShowPlays],
  [LIBRARY_KEYS.showDates, listShowDates],
  [LIBRARY_KEYS.upNextShelf, listUpNextShelf],
  [LIBRARY_KEYS.starred, listStarred],
]

/** The saved choices the first screen draws in: the theme and the Shows page's layout. */
const SETTINGS: [string, () => Promise<unknown>][] = [
  ["the theme", () => themeStore.load()],
  ["the library layout", () => warmLibraryView(AsyncStorage)],
]

/** Reads them all together; one that fails is left for its screen to read and report. */
export async function warmUp(): Promise<void> {
  await Promise.all([
    ...READS.map(async ([key, load]) => {
      try {
        rememberRead(key, await load())
      } catch (cause) {
        console.warn(`Couldn't read ${key} ahead`, cause)
      }
    }),
    ...SETTINGS.map(async ([name, load]) => {
      try {
        await load()
      } catch (cause) {
        console.warn(`Couldn't read ${name} ahead`, cause)
      }
    }),
  ])
}
