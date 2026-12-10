// LOFI-FORK: the podcasts section's moved feeds (see FORK.md).
import { feedKey, findShowByFeed } from "./applePodcasts"
import { normalizeFeedUrl } from "./feedUrl"

/**
 * The address a show's feed has moved to, or null when it has not moved. `newFeedUrl` is the
 * feed's `itunes:new-feed-url`. A missing, empty, non-web or malformed value is no move, and
 * so is an address of the same feed under another spelling or one that another followed show
 * already has (the address is unique, so the show stays where it is).
 */
export function movedFeedUrl(
  show: { id: string; feedUrl: string },
  newFeedUrl: unknown,
  shows: readonly { id: string; feedUrl: string }[],
): string | null {
  if (typeof newFeedUrl !== "string") return null
  const text = newFeedUrl.trim()
  if (!/^https?:\/\//i.test(text)) return null
  let moved: string
  try {
    moved = normalizeFeedUrl(text)
  } catch {
    return null
  }
  if (feedKey(moved) === feedKey(show.feedUrl)) return null
  const other = findShowByFeed(shows, moved)
  return other && other.id !== show.id ? null : moved
}

/**
 * Whether the feed at a new address (`moved`, null when it could not be read) is the same show
 * as `old`, the feed that named it: it has episodes, and it has the same title or shares an
 * episode with the old feed. A feed that names a dead or foreign address keeps its show where
 * it is, because a show moved to such an address is never read again.
 */
export function acceptsMove(
  old: { title: string; episodes: readonly { guid: string }[] },
  moved: { title: string; episodes: readonly { guid: string }[] } | null,
): boolean {
  if (moved === null || moved.episodes.length === 0) return false
  const title = old.title.trim().toLowerCase()
  if (title !== "" && title === moved.title.trim().toLowerCase()) return true
  const known = new Set(old.episodes.map((episode) => episode.guid))
  return moved.episodes.some(
    (episode) => episode.guid !== "" && known.has(episode.guid),
  )
}

/**
 * The followed show this fetched feed already is, or null. A feed is the same show when its
 * `itunes:new-feed-url` is the address of a followed show, or when a followed show with the
 * same title already holds the feed's newest episode (the newest by date, else the first in
 * the feed). `guidsByShow` holds the stored episode guids per show id.
 */
export function sameShowFollowed<
  T extends { id: string; feedUrl: string; title: string },
>(
  feed: {
    title: string
    newFeedUrl?: unknown
    episodes: readonly { guid: string; publishedAt?: number | null }[]
  },
  shows: readonly T[],
  guidsByShow: ReadonlyMap<string, ReadonlySet<string>>,
): T | null {
  if (
    typeof feed.newFeedUrl === "string" &&
    /^https?:\/\//i.test(feed.newFeedUrl.trim())
  ) {
    try {
      const moved = findShowByFeed(
        shows,
        normalizeFeedUrl(feed.newFeedUrl.trim()),
      )
      if (moved) return moved
    } catch {
      // A malformed address is no move.
    }
  }
  let newest: { guid: string; publishedAt?: number | null } | undefined
  for (const episode of feed.episodes) {
    if (episode.guid === "") continue
    if (
      !newest ||
      (episode.publishedAt ?? -Infinity) > (newest.publishedAt ?? -Infinity)
    ) {
      newest = episode
    }
  }
  const title = feed.title.trim().toLowerCase()
  if (!newest || title === "") return null
  return (
    shows.find(
      (show) =>
        show.title.trim().toLowerCase() === title &&
        guidsByShow.get(show.id)?.has(newest.guid) === true,
    ) ?? null
  )
}
