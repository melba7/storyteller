// LOFI-FORK: the podcasts section's "this feed did not change" marks (see FORK.md).
//
// Pure rules for the mark the phone keeps for each show's feed. The native side makes the mark
// (an ETag, a Last-Modified and a fingerprint of the bytes) and asks the server with it. dbFeeds.ts
// keeps it in the cache table.
import type { PodcastFeedData } from "./index"

/** The cache row that holds a show's mark. */
export function markKey(showId: string): string {
  return `feed-mark:${showId}`
}

/** What is kept: the mark and the address it was read from. */
export function markValue(feedUrl: string, mark: string): string {
  return JSON.stringify({ url: feedUrl, mark })
}

/** The kept mark, but only for the same address: a feed that moved is read in full again. */
export function storedMark(
  value: string | null,
  feedUrl: string,
): string | null {
  if (!value) return null
  try {
    const kept: unknown = JSON.parse(value)
    if (typeof kept !== "object" || kept === null) return null
    const { url, mark } = kept as { url?: unknown; mark?: unknown }
    return url === feedUrl && typeof mark === "string" && mark !== ""
      ? mark
      : null
  } catch {
    return null
  }
}

/** True when the native side answered that the feed has not changed since the mark. */
export function isUnchanged(
  answer: PodcastFeedData | { unchanged: true },
): answer is { unchanged: true } {
  return "unchanged" in answer && answer.unchanged === true
}
