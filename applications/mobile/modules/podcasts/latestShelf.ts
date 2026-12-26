// LOFI-FORK: the podcasts section's "Latest Episodes" shelf (see FORK.md).
//
// New's top grid: the newest episodes of the followed shows, drawn as tiles with a long-press
// preview.

import { capsuleLook, dateWords, stripHtml } from "./episodeRowLook"
import { SHELF_GAP } from "./homeLook"
import { shortLength } from "./lengths"
import { type Show, type StoredEpisode } from "./library"

/** How many episodes the grid holds; the Latest page has the rest. */
export const LATEST_SHELF_CAP = 30

/** The row gap of the grid, in points. */
export const GRID_ROW_GAP = 20

/** The widest a grid column is planned to be, so a wide window gets more columns. */
const COLUMN_PLAN = 192

/** How many columns fit in the content's width: two on a phone, more on an unfolded one. */
export function gridColumns(width: number): number {
  return Math.max(2, Math.floor((width + SHELF_GAP) / COLUMN_PLAN))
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
  /** The show's name, for VoiceOver: the tile shows only the cover. Empty when it is not known. */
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

/**
 * The line over an episode's title: "17h ago · 42m", and "17h ago · 12m left" once it was started
 * (what is left at `speed`).
 */
export function tileLine(
  episode: StoredEpisode,
  now: number,
  speed = 1,
): string {
  const started = capsuleLook(episode, speed)
  return [
    dateWords(episode.publishedAt, now),
    started.progress === null
      ? shortLength(episode.durationSeconds)
      : started.words,
  ]
    .filter((part) => part !== "")
    .join(" · ")
}

/** How wide a letter of that line is: 13 semibold with Bold Text, at the text size of Mo's phone. */
const LETTER = { wide: 12.8, plain: 8.9, small: 5.6, thin: 3.6 } as const
/** That size. */
const STEP = 1.118

function letterWidth(letter: string): number {
  if (/[mMwW]/.test(letter)) return LETTER.wide
  if (/[ l]/.test(letter)) return LETTER.thin
  return /[·,.1ftr]/.test(letter) ? LETTER.small : LETTER.plain
}

/**
 * That line where a round button stands at its end and leaves it `width`, at iOS's text size `scale`
 * as far as the tile follows it. Where the whole line has no room it leaves out the length. It is
 * never cut off.
 */
export function lineBeside(line: string, width: number, scale: number): string {
  const wide = [...line].reduce((sum, letter) => sum + letterWidth(letter), 0)
  if ((wide * scale) / STEP <= width) return line
  return line.split(" · ")[0] ?? line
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
    meta: tileLine(episode, now),
    snippet,
  }
}

/** How many letters surely fit on a line of the preview card. */
const TITLE_LETTERS = 29
const NOTES_LETTERS = 34

/**
 * The size of the long-press preview card, with the text at up to 1.2 times its size: the picture's
 * row, the title on up to four lines and the notes on up to six. How many lines there are goes by
 * the letters, so that a short title over short notes leaves no empty half, and the menu under the
 * card has the room. Only the start of the notes is read: the whole of long ones takes long.
 */
export function peekSize(
  title: string,
  notes: string | null,
): { width: number; height: number } {
  const words = (notes ?? "")
    .slice(0, 2000)
    .replace(/<[^>]*>/g, "")
    .trim()
  const titleLines = Math.min(4, Math.ceil(title.length / TITLE_LETTERS))
  const notesLines = Math.min(6, Math.ceil(words.length / NOTES_LETTERS))
  return {
    width: 340,
    height: 108 + 26 * titleLines + (notesLines && 6 + 24 * notesLines),
  }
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
        eyebrow: tileLine(episode, now),
        showTitle: show?.title ?? "",
        played: episode.played,
      }
    })
}
