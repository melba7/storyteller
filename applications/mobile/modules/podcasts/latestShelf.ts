// LOFI-FORK: the podcasts section's "Latest Episodes" shelf (see FORK.md).
//
// New's top shelf: the newest episodes of the followed shows, drawn as tiles.

import { agoLabel } from "./homeLook"
import { type Show, type StoredEpisode } from "./library"

/** How many episodes the shelf holds; the Latest page has the rest. */
export const LATEST_SHELF_CAP = 20

export type LatestTile = {
  key: string
  episodeId: string
  imageUrl: string | null
  title: string
  /** "17h ago · Show Name"; only the age when the show is not known. */
  caption: string
}

/** The newest `cap` dated episodes as tiles, newest first. The input is not changed. */
export function latestShelfTiles(
  episodes: readonly StoredEpisode[],
  shows: readonly Show[],
  now: number,
  cap = LATEST_SHELF_CAP,
): LatestTile[] {
  const byId = new Map(shows.map((show) => [show.id, show]))
  const dated: { episode: StoredEpisode; at: number }[] = []
  for (const episode of episodes) {
    if (episode.publishedAt !== null) {
      dated.push({ episode, at: episode.publishedAt })
    }
  }
  return dated
    .sort((a, b) => b.at - a.at)
    .slice(0, cap)
    .map(({ episode, at }) => {
      const show = byId.get(episode.showId)
      const age = agoLabel(at, now)
      return {
        key: episode.id,
        episodeId: episode.id,
        imageUrl: episode.imageUrl ?? show?.imageUrl ?? null,
        title: episode.title,
        caption: show ? `${age} · ${show.title}` : age,
      }
    })
}
