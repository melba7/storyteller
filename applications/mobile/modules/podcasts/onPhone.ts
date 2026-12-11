// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rule for Home's "On Your Phone" shelf, shown with no connection.
import { sortDownloads } from "./downloads"
import type { ShelfEntry } from "./home"
import type { DownloadInfo } from "./index"
import type { StoredEpisode } from "./library"

/** How many episodes the "On Your Phone" shelf shows. */
export const ON_PHONE_LIMIT = 12

/**
 * The downloaded episodes for the offline Home: newest download first, no more than 12, none
 * already on the Up Next shelf, none that has left the library. An episode in progress is a
 * "resume" card, any other a "new" one.
 */
export function onPhoneEntries(
  downloads: readonly DownloadInfo[],
  episodes: readonly StoredEpisode[],
  onShelf: ReadonlySet<string>,
  limit = ON_PHONE_LIMIT,
): ShelfEntry[] {
  const byId = new Map(episodes.map((episode) => [episode.id, episode]))
  const entries: ShelfEntry[] = []
  for (const info of sortDownloads(downloads)) {
    if (entries.length >= limit) break
    if (info.state !== "downloaded" || onShelf.has(info.episodeId)) continue
    const found = byId.get(info.episodeId)
    if (!found) continue
    const started = !found.played && found.positionSeconds > 0
    entries.push({ episode: found, kind: started ? "resume" : "new" })
  }
  return entries
}
