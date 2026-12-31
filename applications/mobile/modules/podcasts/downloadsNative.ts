// LOFI-FORK: the podcasts section's downloads (see FORK.md).
//
// Thin wrappers over the native module's download functions. Where there is no native
// module (Android, the web) nothing is downloaded and the screens hide the buttons. Not
// imported by any test, because the native module is not there; the rules are in
// downloads.ts.
import { type DownloadInfo, Podcasts } from "./index"

/** Whether this build can download (false on Android and the web). */
export const downloadsAvailable = Podcasts !== null

export async function listDownloads(): Promise<DownloadInfo[]> {
  return (await Podcasts?.listDownloads()) ?? []
}

export async function startDownload(
  episodeId: string,
  url: string,
  type: string,
  automatic = false,
  language: string | null = null,
  showId: string | null = null,
  artworkUrl: string | null = null,
  chaptersUrl: string | null = null,
): Promise<void> {
  await Podcasts?.download(
    episodeId,
    url,
    type,
    automatic,
    language,
    showId,
    artworkUrl,
    chaptersUrl,
  )
}

/**
 * Has the phone look at Up Next now and fetch the next episodes ahead, one at a time: on Wi-Fi,
 * and on mobile data too unless "Download only on Wi-Fi" is on, never in Low Data Mode. The rule is
 * native (DownloadAhead); this only asks for a look. `held` are the episodes the Mac is preparing a
 * copy of, which are not fetched ahead (coming.ts). `copiesOnMobileData` is the switch "Take your
 * Mac's copies on mobile data": with it on, off Wi-Fi, an episode whose copy the Mac already lists
 * waits up to 3 minutes for that copy before it is fetched as it is.
 */
export async function lookAhead(
  held: readonly string[] = [],
  copiesOnMobileData = true,
): Promise<void> {
  await Podcasts?.lookAhead([...held], copiesOnMobileData)
}

export async function cancelDownload(episodeId: string): Promise<void> {
  await Podcasts?.cancelDownload(episodeId)
}

/** `byListener` false is the app's own clean-up, which does not stop download-ahead taking it. */
export async function deleteDownload(
  episodeId: string,
  byListener = true,
): Promise<void> {
  await Podcasts?.deleteDownload(episodeId, byListener)
}

/** Removes the downloads of these episodes (the ones that have none are skipped). */
export async function deleteDownloads(
  episodeIds: readonly string[],
): Promise<void> {
  const have = new Set((await listDownloads()).map((info) => info.episodeId))
  for (const id of episodeIds) if (have.has(id)) await deleteDownload(id)
}

export async function storageUsed(): Promise<number> {
  return (await Podcasts?.storageUsed()) ?? 0
}

export async function getWifiOnly(): Promise<boolean> {
  return (await Podcasts?.getWifiOnly()) ?? false
}

export async function setWifiOnly(on: boolean): Promise<void> {
  await Podcasts?.setWifiOnly(on)
}
