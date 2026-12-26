// LOFI-FORK: the parts of an episode's page (see docs/POLISH-DESIGN.md, FORK.md).
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"

import { BookmarkRow, playBookmark } from "./BookmarkRow"
import { EpisodeSection } from "./EpisodeSection"
import { useEpisodeBookmarks } from "./useBookmarks"

/** The bookmarks of one episode, on its page. Nothing when it has none. */
export function EpisodeBookmarks({
  episode,
  show,
}: {
  episode: StoredEpisode
  show: Show | null
}) {
  const bookmarks = useEpisodeBookmarks(episode.id).data ?? []
  if (bookmarks.length === 0) return null
  return (
    <EpisodeSection title="Bookmarks">
      {bookmarks.map((bookmark, index) => (
        <BookmarkRow
          key={bookmark.id}
          bookmark={bookmark}
          last={index === bookmarks.length - 1}
          onPlay={() => playBookmark(bookmark, episode, show)}
        />
      ))}
    </EpisodeSection>
  )
}
