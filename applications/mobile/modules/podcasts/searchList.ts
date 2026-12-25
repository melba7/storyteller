// LOFI-FORK: the podcasts section's search page (see FORK.md).
//
// In which order Search shows the episodes it found: the best few of Mo's own shows, then all of
// Apple's directory. Pure, so it is tested without a phone.
import { type DirectoryEpisode } from "./directory"
import { normalize } from "./fuzzySearch"
import { type EpisodeHit } from "./search"
import { chartPreview } from "./trendingEpisode"

/** How many episodes of the followed shows come first. The others are behind "Show More". */
export const MINE_FIRST = 5

export type FoundItem =
  | { kind: "heading"; key: string; title: string }
  | { kind: "mine"; key: string; hit: EpisodeHit; last: boolean }
  /** So many more episodes of the followed shows were found. */
  | { kind: "more"; key: string; count: number }
  | { kind: "all"; key: string; found: DirectoryEpisode; last: boolean }

const sameEpisode = (title: string, show: string) =>
  `${normalize(title)}|${normalize(show)}`

/**
 * The rows of the episodes that were found. `whole` shows every episode of the followed shows. One
 * that Apple's directory found too stands only once.
 */
export function foundEpisodes(
  mine: readonly EpisodeHit[],
  all: readonly DirectoryEpisode[],
  whole: boolean,
): FoundItem[] {
  const first = whole ? mine : mine.slice(0, MINE_FIRST)
  const known = new Set(
    mine.map((hit) => sameEpisode(hit.episode.title, hit.showTitle)),
  )
  const others = all.filter(
    (found) => !known.has(sameEpisode(found.title, found.showTitle)),
  )
  const hidden = mine.length - first.length
  const items: FoundItem[] = []
  if (first.length > 0) {
    items.push({
      kind: "heading",
      key: "heading:mine",
      title: "From Your Shows",
    })
    first.forEach((hit, index) =>
      items.push({
        kind: "mine",
        key: `mine:${hit.episode.id}`,
        hit,
        last: index === first.length - 1 && hidden === 0,
      }),
    )
    if (hidden > 0) items.push({ kind: "more", key: "more", count: hidden })
  }
  if (others.length > 0) {
    items.push({
      kind: "heading",
      key: "heading:all",
      title: first.length > 0 ? "All Episodes" : "Episodes",
    })
    others.forEach((found, index) =>
      items.push({
        kind: "all",
        key: `all:${found.id}`,
        found,
        last: index === others.length - 1,
      }),
    )
  }
  return items
}

/** The answer as its show's preview would hold it, so that it plays. Null when it cannot. */
export function foundPreview(found: DirectoryEpisode) {
  return chartPreview({
    ...found,
    episodeId: found.id,
    showId: "",
    showName: found.showTitle,
  })
}

/** The quiet line of a result: what is known, with dots between. */
export function resultLine(...parts: string[]): string {
  return parts.filter((part) => part !== "").join(" · ")
}
