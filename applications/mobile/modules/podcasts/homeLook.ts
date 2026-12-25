// LOFI-FORK: the podcasts section's Home (see FORK.md).
//
// Pure rules for how Home's cards and shelves read: the line over a card's title, the
// description without markup and how often a show updates.
import { type Room } from "@/apple-look/foldRules"
import { BUTTON, SPACE } from "@/apple-look/look"
import { fillsScreen } from "@/apple-look/sheetFrame"
import { type ShelfTile } from "@/apple-look/tileRules"

import { cadenceWord } from "./cadence"
import { type ShelfEntry } from "./home"
import type { DownloadInfo } from "./index"
import { formatEpisodeDate } from "./library"
import { withoutLinks } from "./notesLinks"
import { queueDownloadWords } from "./queueLook"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "now", "12m ago", "17h ago", "5d ago", and the date after 30 days. */
export function agoLabel(at: number, now: number): string {
  const age = Math.max(0, now - at)
  if (age < MINUTE) return "now"
  if (age < HOUR) return `${Math.floor(age / MINUTE)}m ago`
  if (age < DAY) return `${Math.floor(age / HOUR)}h ago`
  if (age < 30 * DAY) return `${Math.floor(age / DAY)}d ago`
  return formatEpisodeDate(at)
}

/**
 * The tinted line over a card's title: "New · 17h ago" for a new episode (from its date),
 * "Resume · 5d ago" for one in progress and "Played · 5d ago" for a played one (both from when
 * it was last played).
 */
export function cardLine(entry: ShelfEntry, now: number): string {
  const { episode, kind } = entry
  const word =
    kind === "resume" ? "Resume" : kind === "played" ? "Played" : "New"
  const at =
    kind === "new"
      ? episode.publishedAt
      : (episode.lastPlayedAt ?? episode.publishedAt)
  return at === null ? word : `${word} · ${agoLabel(at, now)}`
}

/**
 * A card to VoiceOver: its title, its show, its line and how its download stands. The sign of the
 * download has no words of its own.
 */
export function cardLabel(
  title: string,
  show: string,
  line: string,
  download: DownloadInfo["state"] | undefined,
): string {
  const words = [line, queueDownloadWords(download)].filter(
    (part) => part !== "",
  )
  return `${title}, ${show}. ${words.join(", ")}`
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

/** Show notes as one plain line: tags gone, entities read, white space collapsed. */
export function plainText(html: string): string {
  return withoutLinks(html)
    .replace(/<\s*(br|\/p|\/div|\/li)\b[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
      if (name[0] === "#") {
        const code =
          name[1] === "x" || name[1] === "X"
            ? parseInt(name.slice(2), 16)
            : parseInt(name.slice(1), 10)
        return Number.isFinite(code) && code > 0 && code < 0x110000
          ? String.fromCodePoint(code)
          : ""
      }
      return ENTITIES[name.toLowerCase()] ?? whole
    })
    .replace(/\s+/g, " ")
    .trim()
}

/** "Updated Daily", "Weekly", "Biweekly" or "Monthly"; empty when the rhythm is unknown. */
export function updateCadence(dates: readonly number[], now: number): string {
  const word = cadenceWord(dates, now)
  return word ? `Updated ${word}` : ""
}

/** The words of a card at the plain text size: its date, and one line of its title or notes. */
const CARD_DATE = 16.1 + 2
const CARD_LINE = 17.89
/** From a card's words to its pill. */
export const OVER_CARD_PILL = 12
/** What the show's cover keeps free on a card: over itself and at its sides, and to the words. */
const AROUND_COVER = 32
const UNDER_COVER = 14

/**
 * The show's cover on the card of an episode without a picture of its own. It is never cut: it is
 * as large as the room over the words allows, and stands in the middle of that. `lines` is how many
 * lines the title and the notes have, `scale` how much larger than plain they are written.
 */
export function coverOnCard(
  { width, height }: { width: number; height: number },
  lines: number,
  scale: number,
): { side: number; top: number } {
  const words = (CARD_DATE + lines * CARD_LINE) * scale
  const under = SPACE.insideCard + BUTTON.small + OVER_CARD_PILL + words
  const room = height - under - UNDER_COVER
  const side = Math.floor(
    Math.min(width - 2 * AROUND_COVER, room - AROUND_COVER),
  )
  return { side, top: Math.round((room - side + AROUND_COVER) / 2) }
}

const LYING = { width: 340, height: 152 } as const
/** On a lying card the letters of the date begin level with its cover. */
export const LYING_WORDS_TOP = SPACE.insideCard - 4
/** The least that a lying card has between its words and its pill. */
const OVER_LYING_PILL = 10

/**
 * The size of a big card on a phone on its side, where a standing one has its title and its pill
 * under the mini player: the card lies, its cover at the left of its words. Null everywhere else.
 */
export function lyingCard(room: Room, gap: number): ShelfTile | null {
  return fillsScreen(room) ? { ...LYING, gap, step: LYING.width + gap } : null
}

/** How many lines the title and the notes have on a lying card, for words this much larger. */
export function linesOnLyingCard(scale: number): number {
  const pill = SPACE.insideCard + BUTTON.small + OVER_LYING_PILL
  const room = LYING.height - LYING_WORDS_TOP - pill
  return Math.floor((room - CARD_DATE * scale) / (CARD_LINE * scale))
}

/** How wide a page is, at iOS's normal text size, on which a heading's row has room for the ride. */
const RIDE_BESIDE = 465

/** Whether the line of the ride stands at the end of the row of "Up Next", or under it. */
export function rideBesideHeading(width: number, fontScale: number): boolean {
  return width >= RIDE_BESIDE * Math.max(1, fontScale)
}

/** The space between neighbouring shelf tiles. */
export const SHELF_GAP = 12

/**
 * Where a row rests that was moved by `x` points, now that its cards with their gaps are `step`
 * points wide and no longer `old`: at the same card.
 */
export function restingAt(x: number, old: number, step: number): number {
  return old === step ? x : Math.round(x / old) * step
}

/** How far the shelf's text may grow with the system text size (its `maxFontSizeMultiplier`). */
export const SHELF_MAX_TEXT_SCALE = 1.2

/** Rows in one page of the episode shelf. */
export const EPISODE_ROWS = 3

/** Splits a list into pages of `EPISODE_ROWS`; the last page may be shorter. */
export function pagesOfRows<T>(items: readonly T[]): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < items.length; i += EPISODE_ROWS) {
    pages.push(items.slice(i, i + EPISODE_ROWS))
  }
  return pages
}
