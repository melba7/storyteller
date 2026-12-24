// LOFI-FORK: where a show on a chart leads (see FORK.md).
import { findShowByFeed } from "./applePodcasts"
import { previewHref, showHref } from "./routes"

/**
 * A followed show on a chart opens its own page, any other one a preview of its feed. Going
 * straight to the page matters for a tile that zooms: the preview of a followed show swaps
 * itself for the page, which would break the zoom half way.
 */
export function chartShowHref(
  segments: readonly string[],
  followed: readonly { id: string; feedUrl: string }[],
  show: { feedUrl: string; imageUrl: string | null },
) {
  const own = findShowByFeed(followed, show.feedUrl)
  return own
    ? showHref(segments, own.id)
    : previewHref(segments, show.feedUrl, { image: show.imageUrl })
}
