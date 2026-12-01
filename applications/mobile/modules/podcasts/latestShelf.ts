// LOFI-FORK: the podcasts section's "Latest Episodes" shelf (see FORK.md).
//
// New's top grid: the newest episodes of the followed shows, drawn as tiles with a long-press
// preview.

import { type MenuItem } from "./episodeMenuModel"
import { dateWords, shortLength, stripHtml } from "./episodeRowLook"
import { SHELF_GAP, SHELF_GUTTER } from "./homeLook"
import { type Show, type StoredEpisode } from "./library"

/** How many episodes the grid holds; the Latest page has the rest. */
export const LATEST_SHELF_CAP = 30

/** The row gap of the grid, in points. */
export const GRID_ROW_GAP = 20

/** The widest a grid column is planned to be, so a wide window gets more columns. */
const COLUMN_PLAN = 192

/** How many columns fit: two on a phone, more on a tablet or an unfolded window. */
export function gridColumns(width: number): number {
  return Math.max(
    2,
    Math.floor((width - 2 * SHELF_GUTTER + SHELF_GAP) / COLUMN_PLAN),
  )
}

/** The side of a tile's square artwork for `columns` across `width`. */
export function gridTileSize(width: number, columns: number): number {
  return Math.floor(
    (width - 2 * SHELF_GUTTER - SHELF_GAP * (columns - 1)) / columns,
  )
}

export type LatestTile = {
  key: string
  episodeId: string
  imageUrl: string | null
  title: string
  episode: StoredEpisode
  show: Show | null
  /** "17h ago · 42m": the date words and the length, whichever are known. */
  eyebrow: string
  /** The show's name; empty when the show is not known. */
  showTitle: string
  played: boolean
}

export type TilePreview = {
  /** The whole title. */
  title: string
  showTitle: string
  meta: string
  /** The notes as plain text, cut at a word to about 280 characters; empty without notes. */
  snippet: string
}

const SNIPPET_MAX = 280

function eyebrowOf(episode: StoredEpisode, now: number): string {
  return [
    dateWords(episode.publishedAt, now),
    shortLength(episode.durationSeconds),
  ]
    .filter((part) => part !== "")
    .join(" · ")
}

/** What the long-press preview card says about an episode. */
export function tilePreview(
  episode: StoredEpisode,
  show: Show | null,
  now: number,
): TilePreview {
  let snippet = stripHtml(episode.notes ?? "")
  if (snippet.length > SNIPPET_MAX) {
    const cut = snippet.slice(0, SNIPPET_MAX)
    const space = cut.lastIndexOf(" ")
    snippet = `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`
  }
  return {
    title: episode.title,
    showTitle: show?.title ?? "",
    meta: eyebrowOf(episode, now),
    snippet,
  }
}

/**
 * The size of the long-press preview card. With notes it holds the art row, four lines of
 * title and six of notes, with the text up to 1.1 times its size; without notes it is shorter,
 * so the card has no empty lower half.
 */
export function peekSize(preview: Pick<TilePreview, "snippet">): {
  width: number
  height: number
} {
  return { width: 320, height: preview.snippet === "" ? 224 : 364 }
}

/** The long-press menu on a tile: Apple's titles and symbols, in this order. */
export function tileActions({ starred }: { starred: boolean }): MenuItem[] {
  return [
    { id: "play", title: "Play", icon: "play.fill" },
    {
      id: "next",
      title: "Play Next",
      icon: "text.line.first.and.arrowtriangle.forward",
    },
    {
      id: "last",
      title: "Play Last",
      icon: "text.line.last.and.arrowtriangle.forward",
    },
    {
      id: "save",
      title: starred ? "Unsave" : "Save",
      icon: starred ? "bookmark.fill" : "bookmark",
    },
    { id: "episode", title: "Go to Episode", icon: "info.circle" },
    { id: "show", title: "Go to Show", icon: "dot.radiowaves.up.forward" },
  ]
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
    .map(({ episode }) => {
      const show = byId.get(episode.showId)
      return {
        key: episode.id,
        episodeId: episode.id,
        imageUrl: episode.imageUrl ?? show?.imageUrl ?? null,
        title: episode.title,
        episode,
        show: show ?? null,
        eyebrow: eyebrowOf(episode, now),
        showTitle: show?.title ?? "",
        played: episode.played,
      }
    })
}
