// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rule for Home's "On Your Phone" shelf, shown with no connection.
import { type DownloadMap, finishedIdsReader, sortDownloads } from "./downloads"
import type { ShelfEntry } from "./home"
import type { DownloadInfo } from "./index"
import type { StoredEpisode } from "./library"

/**
 * The finished downloads as a list that keeps its identity through every progress step of the
 * others, so Home draws again only when a download finishes or goes.
 */
export function finishedDownloadsReader(): (
  map: DownloadMap,
) => readonly DownloadInfo[] {
  const ids = finishedIdsReader()
  let readIds: ReadonlySet<string> | null = null
  let list: readonly DownloadInfo[] = []
  return (map) => {
    const now = ids(map)
    if (now !== readIds) {
      readIds = now
      list = [...now].flatMap((id) => (map[id] ? [map[id]] : []))
    }
    return list
  }
}

/** How many episodes the "On Your Phone" shelf shows. */
export const ON_PHONE_LIMIT = 12

/**
 * The downloaded episodes for the offline Home: newest download first, no more than 12, none
 * already on the Up Next shelf, none that has left the library. An episode in progress is a
 * "resume" card, a played one a "played" card, any other a "new" one.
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
    const kind = found.played ? "played" : started ? "resume" : "new"
    entries.push({ episode: found, kind })
  }
  return entries
}
