import { syncApplePodcastsBriefly } from "./appleSync"
import { archivesByItself, episodesToArchive } from "./archive"
// LOFI-FORK: the podcasts section's automatic downloads and clean-up (see FORK.md).
//
// What the app does by itself when it comes to the front and in the background task: follow
// what the Mac wrote from Apple Podcasts (appleSync.ts), have the phone look at Up Next and
// fetch the next two episodes ahead (one at a time, on mobile data too unless "Download only on
// Wi-Fi" is on), read every feed, download each show's newest new episode (always on Wi-Fi),
// download the first episodes of the playlists that ask for it, put new episodes in Up Next
// where a show says so (both in newEpisodesRun.ts), delete played downloads after a day, delete
// automatic downloads never started past each show's newest 2 and archive what each show's rules
// say. The rules are in automatic.ts, unstartedDownloads.ts and archive.ts. Not imported by any
// test, because the database and the native module are not there.
import {
  APPLE_WAIT_BACKGROUND_MS,
  APPLE_WAIT_OPEN_MS,
  type AutomaticSettings,
  EXCHANGE_WAIT_MS,
  downloadsToDelete,
  mergeFollowUps,
  refreshDue,
  waitAtMost,
} from "./automatic"
import {
  loadFollowUps,
  loadLastRun,
  loadSettings,
  saveFollowUps,
  saveLastRun,
} from "./automaticSettings"
import { withoutHeld } from "./coming"
import { heldEpisodeIds } from "./comingRun"
import {
  listEpisodesByIds,
  listEpisodesInOrder,
  listShowEpisodes,
  listShows,
} from "./db"
import { importPendingBookmarks } from "./dbBookmarks"
import { refreshAllShows } from "./dbFeeds"
import { listPlaylists, smartEpisodeIds } from "./dbPlaylists"
import { archiveEpisodes, syncShowSettings } from "./dbSettings"
import {
  deleteDownload,
  listDownloads,
  lookAhead,
  startDownload,
} from "./downloadsNative"
import { followUp } from "./newEpisodesRun"
import { player } from "./playerInstance"
import { filterDownloaded, playlistDownloads } from "./playlistRules"
import { runTeachingSync, teachingSyncDone } from "./teachingRun"
import { unstartedToDelete } from "./unstartedDownloads"
import { listUpNext } from "./upNextNative"

let running: Promise<void> | null = null

type Added = Awaited<ReturnType<typeof refreshAllShows>>["added"]

/**
 * Downloads the first few episodes of each playlist that asks for it, on Wi-Fi only. What
 * is already on the phone, on its way or failed is left alone. Returns every episode the
 * playlists download, also those already on the phone, so clearing unstarted downloads keeps them.
 */
async function downloadForPlaylists(
  now: number,
  settings: AutomaticSettings,
): Promise<Set<string>> {
  const playlists = (await listPlaylists()).filter(
    (p) => p.kind === "smart" && p.autoDownload,
  )
  if (playlists.length === 0) return new Set()
  const infos = await listDownloads()
  // With "delete played downloads" on, a played episode would be fetched and deleted again.
  const skipPlayed = settings.deletePlayed
  const known = new Set(infos.map((info) => info.episodeId))
  const onPhone = new Set(
    infos.filter((info) => info.state === "downloaded").map((i) => i.episodeId),
  )
  const matches = new Map<string, { id: string; played: boolean }[]>()
  for (const playlist of playlists) {
    matches.set(
      playlist.id,
      filterDownloaded(
        await smartEpisodeIds(playlist, now),
        playlist.rules,
        onPhone,
      ),
    )
  }
  const wanted = playlistDownloads(playlists, matches, new Set(), skipPlayed)
  const missing = withoutHeld(
    playlistDownloads(playlists, matches, known, skipPlayed),
    await heldEpisodeIds(),
  )
  const shows = await listShows()
  const languages = new Map(shows.map((s) => [s.id, s.language]))
  const covers = new Map(shows.map((s) => [s.id, s.imageUrl]))
  for (const episode of await listEpisodesInOrder(missing.map((e) => e.id))) {
    try {
      await startDownload(
        episode.id,
        episode.audioUrl,
        episode.audioType,
        true,
        languages.get(episode.showId) ?? null,
        episode.showId,
        episode.imageUrl ?? covers.get(episode.showId) ?? null,
        episode.chaptersUrl,
      )
    } catch (cause) {
      console.warn("Couldn't start a playlist download", cause)
    }
  }
  return new Set(wanted.map((episode) => episode.id))
}

/**
 * Has the phone look at Up Next and fetch the next episodes ahead, one at a time, on Wi-Fi and on
 * mobile data too unless "Download only on Wi-Fi" is on. An episode queued with no network is
 * fetched this way once the app opens or the background refresh runs (the phone itself looks when
 * the network returns while the app is running). The listener's switch for the Mac's copies on
 * mobile data goes along, read here when the caller has not just read the settings. A failure is
 * logged, not thrown. The settings screen calls it too, once that switch has been saved.
 */
export async function lookAheadInUpNext(settings?: AutomaticSettings) {
  await Promise.all([heldEpisodeIds(), settings ?? loadSettings()])
    .then(([held, { copiesOnMobileData }]) =>
      lookAhead([...held], copiesOnMobileData),
    )
    .catch((cause: unknown) =>
      console.warn("Couldn't look ahead in Up Next", cause),
    )
}

/**
 * What happens for episodes a refresh just added: the newest downloads by itself where the
 * show says so, they go in Up Next where it says so, and the listener is told. The automatic
 * run and a pull-to-refresh both end here. A failure is logged, not thrown.
 */
export async function followUpNew(
  added: Added,
  settings?: AutomaticSettings,
): Promise<void> {
  const waiting = await followUp(added, settings, [])
  // Kept for the automatic run, which offers them for download again.
  if (waiting.length > 0)
    await saveFollowUps(mergeFollowUps(await loadFollowUps(), waiting))
}

/** Archives what each show's rules say, never the loaded episode or one in Up Next. */
async function archiveByRules(now: number) {
  const shows = (await listShows()).filter((s) => archivesByItself(s.settings))
  if (shows.length === 0) return
  const context = {
    now,
    loadedId: player.getView().episode?.id ?? null,
    queuedIds: new Set((await listUpNext()).map((item) => item.id)),
  }
  for (const show of shows) {
    try {
      const ids = episodesToArchive(
        await listShowEpisodes(show.id),
        show.settings,
        context,
      )
      await archiveEpisodes(ids)
    } catch (cause) {
      console.warn("Couldn't archive episodes automatically", cause)
    }
  }
}

async function deletePlayed(now: number, settings: AutomaticSettings) {
  if (!settings.deletePlayed) return
  const finished = (await listDownloads()).filter(
    (info) => info.state === "downloaded",
  )
  const episodes = await listEpisodesByIds(
    finished.map((info) => info.episodeId),
  )
  const downloadedAt = new Map(
    finished.map((info) => [info.episodeId, info.date]),
  )
  const ids = downloadsToDelete(
    episodes.map((episode) => ({
      id: episode.id,
      played: episode.played,
      lastPlayedAt: episode.lastPlayedAt,
      downloadedAt: downloadedAt.get(episode.id) ?? null,
    })),
    now,
    player.getView().episode?.id ?? null,
    settings,
    new Set((await listUpNext()).map((item) => item.id)),
  )
  for (const id of ids) {
    try {
      await deleteDownload(id, false)
    } catch (cause) {
      console.warn("Couldn't delete a played download", cause)
    }
  }
}

/**
 * Deletes the automatic downloads the listener never started, past each show's newest 2 (the rule
 * is in unstartedDownloads.ts). Never the loaded episode, one in Up Next or one a playlist
 * downloads (`playlistIds`).
 */
async function deleteUnstarted(playlistIds: ReadonlySet<string>) {
  const automatic = (await listDownloads()).filter(
    (info) => info.state === "downloaded" && info.automatic === true,
  )
  if (automatic.length === 0) return
  const episodes = await listEpisodesByIds(
    automatic.map((info) => info.episodeId),
  )
  const queued = (await listUpNext()).map((item) => item.id)
  const ids = unstartedToDelete(
    episodes.map((episode) => ({
      id: episode.id,
      showId: episode.showId,
      publishedAt: episode.publishedAt,
      automatic: true,
      started:
        episode.played ||
        episode.lastPlayedAt !== null ||
        episode.positionSeconds > 0,
    })),
    player.getView().episode?.id ?? null,
    new Set([...queued, ...playlistIds]),
  )
  for (const id of ids) {
    try {
      await deleteDownload(id, false)
    } catch (cause) {
      console.warn("Couldn't delete an unstarted download", cause)
    }
  }
}

/**
 * Refreshes the feeds, starts the new downloads, queues new episodes where asked, deletes the
 * played downloads and archives by the shows' rules. A run already going is joined, and then
 * the first caller's `appleWaitMs` stays.
 */
export function runAutomatic(
  options: { appleWaitMs?: number; feedsAtOnce?: number } = {},
): Promise<void> {
  running ??= (async () => {
    try {
      const now = Date.now()
      const settings = await loadSettings()
      // First, before the feeds: the background task's time may run out in them, and a download
      // that has started carries on after it.
      await lookAheadInUpNext(settings)
      // The headphones' bookmarks, which the background task may be the first to see.
      await importPendingBookmarks().catch((cause) =>
        console.warn("Couldn't import the headphone bookmarks", cause),
      )
      // First, so a show followed on the Mac is in the library when the feeds are read, but
      // the feeds wait for it no longer than `appleWaitMs` (the background task's long wait
      // unless the caller says otherwise).
      await syncApplePodcastsBriefly(
        options.appleWaitMs ?? APPLE_WAIT_BACKGROUND_MS,
      )
      // The Mac's teaching files come in and the phone's notes go out, in the background.
      runTeachingSync()
      // The new episodes are kept as each show is read, so a run that is cut short (the
      // background task's time ran out) still follows them up next time.
      // Kept with them are the new episodes that waited for the Mac's copy on earlier runs:
      // they were queued and announced then, and are only offered for download again.
      const saved = await loadFollowUps()
      const waited = saved.filter((e) => e.waitingSince !== undefined)
      let todo = saved.filter((e) => e.waitingSince === undefined)
      await refreshAllShows({
        appleSync: false,
        ...(options.feedsAtOnce ? { feedsAtOnce: options.feedsAtOnce } : {}),
        onAdded: async (batch) => {
          todo = mergeFollowUps(todo, batch)
          await saveFollowUps([...waited, ...todo])
        },
      })
      await syncShowSettings().catch((cause) =>
        console.warn("Couldn't save the show settings for the player", cause),
      )
      await saveFollowUps(await followUp(todo, settings, waited))
      const playlistIds = await downloadForPlaylists(now, settings).catch(
        (cause: unknown) => {
          console.warn("Couldn't download for the playlists", cause)
          return null
        },
      )
      await deletePlayed(now, settings)
      // Only when the playlists' episodes are known, so one of theirs is never deleted.
      if (playlistIds !== null)
        await deleteUnstarted(playlistIds).catch((cause: unknown) =>
          console.warn("Couldn't delete unstarted downloads", cause),
        )
      await archiveByRules(now)
      await saveLastRun(now)
      // The exchange with the Mac was started without waiting: the background task is not ended
      // in the middle of it, but is not held for more than a short while either.
      await waitAtMost(teachingSyncDone(), EXCHANGE_WAIT_MS)
    } finally {
      running = null
    }
  })()
  return running
}

/**
 * The same, when the last run was 30 or more minutes ago. Otherwise only the Apple Podcasts
 * follow list is read, which is cheap, so a show followed on the Mac shows up on every open.
 */
export async function runIfDue(
  options: { feedsAtOnce?: number } = {},
): Promise<void> {
  if (!refreshDue(await loadLastRun(), Date.now())) {
    await lookAheadInUpNext()
    await syncApplePodcastsBriefly(APPLE_WAIT_OPEN_MS)
    runTeachingSync()
    // In full at startup, so the player has every show's settings even on a quiet open.
    await syncShowSettings().catch((cause) =>
      console.warn("Couldn't save the show settings for the player", cause),
    )
    return
  }
  await runAutomatic({ ...options, appleWaitMs: APPLE_WAIT_OPEN_MS })
}
