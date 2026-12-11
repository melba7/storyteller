// LOFI-FORK: the podcasts section's automatic downloads and clean-up (see FORK.md).
//
// The rule that keeps automatic downloads from piling up: the app downloads each followed
// show's newest episode by itself, and the ones the listener never starts would otherwise stay
// for good. The rule (2026-12-11): each show keeps its newest 2 that were never started. The
// run that applies it is in automaticRun.ts.
import { isLocalEpisodeId } from "./localFiles"

/** How many automatic downloads of a show the listener has not started stay on the phone. */
export const KEEP_UNSTARTED_PER_SHOW = 2

/** A finished download, with what the library knows about the episode. */
export type AutomaticDownload = {
  id: string
  showId: string
  publishedAt: number | null
  /** Asked for by the app by itself (a new episode or a playlist), not by the listener. */
  automatic: boolean
  /** Played, or listened to at all (a last-played time or a place in it). */
  started: boolean
}

/**
 * Which automatic downloads to delete because the listener never started them: of each show's,
 * the newest `KEEP_UNSTARTED_PER_SHOW` stay and the older ones go (an undated episode is the
 * oldest). Downloads the listener asked for, started ones and added files are left alone and do
 * not count. The loaded episode and `keptIds` (Up Next, what a playlist downloads) are never
 * deleted, but they still count among the newest.
 */
export function unstartedToDelete(
  downloads: readonly AutomaticDownload[],
  loadedId: string | null,
  keptIds: ReadonlySet<string>,
): string[] {
  const byShow = new Map<string, AutomaticDownload[]>()
  for (const download of downloads) {
    if (!download.automatic || download.started) continue
    if (isLocalEpisodeId(download.id)) continue
    const list = byShow.get(download.showId) ?? []
    list.push(download)
    byShow.set(download.showId, list)
  }
  const ids: string[] = []
  for (const list of byShow.values()) {
    const newestFirst = [...list].sort(
      (a, b) =>
        (b.publishedAt ?? -Infinity) - (a.publishedAt ?? -Infinity) ||
        a.id.localeCompare(b.id),
    )
    for (const download of newestFirst.slice(KEEP_UNSTARTED_PER_SHOW)) {
      if (download.id !== loadedId && !keptIds.has(download.id)) {
        ids.push(download.id)
      }
    }
  }
  return ids
}
