// LOFI-FORK: the podcasts section's "Fill for My Ride" (see FORK.md).
//
// Starts the downloads of a ride plan quietly, the way the bulk "Download" does: no alert for
// each episode; the caller says one thing at the end, and only if none could start.

/** One episode to download, with what the native download takes. */
export type RideTarget = {
  id: string
  url: string
  type: string
  language: string | null
  showId: string | null
  artworkUrl: string | null
}

/** startDownload's shape (downloadsNative.ts). */
type Start = (
  episodeId: string,
  url: string,
  type: string,
  automatic: boolean,
  language: string | null,
  showId: string | null,
  artworkUrl: string | null,
) => Promise<void>

/** Starts each in turn; one that fails does not stop the others. */
export async function startAll(
  targets: readonly RideTarget[],
  start: Start,
): Promise<{ started: number; failed: number; firstError: unknown }> {
  let started = 0
  let failed = 0
  let firstError: unknown = null
  for (const item of targets) {
    try {
      await start(
        item.id,
        item.url,
        item.type,
        false,
        item.language,
        item.showId,
        item.artworkUrl,
      )
      started += 1
    } catch (cause) {
      if (failed === 0) firstError = cause
      failed += 1
    }
  }
  return { started, failed, firstError }
}
