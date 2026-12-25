// LOFI-FORK: what an episode's page says and how it is laid out (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure, so it is tested without a phone. The sizes are Apple Podcasts' on Mo's iPhone Duo.
import { BUTTON } from "@/apple-look/look"

import { formatStorage } from "./downloads"
import { capsuleLook, dateWords, seasonEpisode } from "./episodeRowLook"
import { shortLength } from "./lengths"
import { type StoredEpisode } from "./library"
import { OFF_FOLD, coverBeside } from "./showPage"

/** The picture beside a list, on the open phone upright and on other phones. */
const BESIDE = 264
const LARGE = 300
const MIDDLE = 200
/** A long title takes room from the picture, down to this. */
const LEAST = 120
/** One as wide as this is the open phone's, upright. */
const WIDE = 600

/** Where the picture starts under the glass's upper edge when the bar's buttons stand at the side. */
const TOP = 36
/** And under the bar where they stand at the top. */
const UNDER_BAR = 10

/** What the mini player covers at the glass's lower edge, alone and with the tabs under it. */
const MINI = { alone: 72, overTabs: 139 } as const
/** Between the buttons and the mini player. */
const OVER_MINI = 10

/** The distances of the page's first part, in points. The page draws them, `episodeTop` counts them. */
export const EPISODE_HEAD = {
  /** Between the picture and the date. */
  underPicture: 45,
  underDate: 4,
  underTitle: 12,
  /** The show's small cover. */
  show: 32,
  overButtons: 24,
} as const

export interface EpisodeTop {
  /** The picture is this square. */
  side: number
  /** It starts so far under the glass's upper edge. */
  top: number
  /** A phone on its side: the words and the buttons stand at the picture's right. */
  across: boolean
  /** Between the picture and the words. */
  gap: number
}

/** How high the date, the title, the show and the main button are together. */
function wordsHeight({ lines, scale }: { lines: number; scale: number }) {
  const { underDate, underTitle, show, overButtons } = EPISODE_HEAD
  const words = (17.88 + 32.2 * lines) * scale
  const name = Math.max(show, 21.46 * scale)
  return words + underDate + underTitle + name + overButtons + BUTTON.height
}

/**
 * How large the episode's picture is, and where it stands. The page's main button has to be free
 * when the page opens, so the picture gives way to a long title: what the mini player leaves, less
 * the words and the button, is the picture's.
 */
export function episodeTop(
  room: { width: number; height: number },
  /** It stands in the left half of the open phone, beside a list. */
  beside: boolean,
  bar: { height: number; atSide: boolean },
  /** How many lines the title takes (`titleLines`), and how much iOS lets text grow. */
  words = { lines: 1, scale: 1 },
  /** Where the fold lies while the phone is half folded: the picture stands over it. */
  fold: number | null = null,
): EpisodeTop {
  const low = coverBeside(room, bar)
  if (low) return { ...low, across: true }
  const top = bar.atSide ? TOP : bar.height + UNDER_BAR
  if (fold !== null) {
    const side = Math.floor(fold - OFF_FOLD - top)
    return { side, top, across: false, gap: 2 * OFF_FOLD }
  }
  const gap = EPISODE_HEAD.underPicture - (beside ? 9 : 0)
  const free =
    room.height -
    (bar.atSide ? MINI.alone : MINI.overTabs) -
    OVER_MINI -
    top -
    gap -
    wordsHeight(words)
  const most = beside ? BESIDE : room.width >= WIDE ? LARGE : MIDDLE
  return {
    side: Math.min(most, Math.max(LEAST, Math.floor(free))),
    top,
    across: false,
    gap,
  }
}

/** The size of the title's letters, before iOS lets them grow (`pageTitle` in apple-look/type.ts). */
const TITLE_SIZE = 26.83

/** How wide a letter of the title is, as a part of its size: iOS's bold with Bold Text on. */
function letterWidth(letter: string): number {
  if (/\s/.test(letter)) return 0.23
  if (/[iljI.,:;'\u2019!|\u00b7]/.test(letter)) return 0.3
  if (/[frt()[\]"\u201c\u201d\u2013/-]/.test(letter)) return 0.42
  if (/[mwMW%@&\u2014]/.test(letter)) return 0.92
  if (/[\p{Lu}\p{N}?]/u.test(letter)) return 0.72
  // Chinese, Japanese and Korean letters and pictures are square.
  return letter > "\u2e80" ? 1 : 0.62
}

/**
 * How many lines a title takes in a column so wide, counted from its letters. Whatever is laid out
 * around the title then has its place in the page's first frame.
 */
export function titleLines(title: string, width: number, scale: number) {
  const room = width / (TITLE_SIZE * scale)
  let lines = 1
  let used = 0
  for (const word of title.trim().split(/\s+/)) {
    const long = [...word].reduce((sum, letter) => sum + letterWidth(letter), 0)
    const longer = used === 0 ? long : used + letterWidth(" ") + long
    if (longer <= room) {
      used = longer
      continue
    }
    // The word starts a line of its own. One that is longer than a line is broken.
    const over = Math.ceil(long / room) - 1
    lines += (used === 0 ? 0 : 1) + over
    used = long - over * room
  }
  return lines
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/** "17h ago" on the first day, then "December 17", with the year when it is not this one. */
export function longDate(publishedAt: number | null, now: number): string {
  const words = dateWords(publishedAt, now)
  if (publishedAt === null || words === "" || words.endsWith("ago"))
    return words
  const date = new Date(publishedAt)
  return words.replace(/^\w+/, MONTHS[date.getMonth()] ?? "")
}

/** The line over the title: the date, season and episode, and whether it was played. */
export function episodeLine(
  episode: Pick<StoredEpisode, "publishedAt" | "season" | "number" | "played">,
  now: number,
): string {
  return [
    longDate(episode.publishedAt, now),
    seasonEpisode(episode.season, episode.number),
    episode.played ? "Played" : "",
  ]
    .filter((part) => part !== "")
    .join(" · ")
}

/** What the page's pill says, and what VoiceOver reads for it. */
export function episodePill(
  episode: Pick<
    StoredEpisode,
    "durationSeconds" | "positionSeconds" | "played"
  >,
  playing: boolean,
  speed: number,
): { label: string; spoken: string } {
  if (playing) return { label: "Pause", spoken: "Pause" }
  if (episode.played) return { label: "Play Again", spoken: "Play again" }
  const look = capsuleLook(episode, speed)
  if (look.label === "") return { label: "Play", spoken: "Play" }
  return look.progress === null
    ? { label: look.label, spoken: `Play, ${look.spoken}` }
    : { label: look.words, spoken: `Resume, ${look.spoken}` }
}

export type FactId =
  | "show"
  | "publisher"
  | "published"
  | "length"
  | "number"
  | "size"
  | "transcript"
  | "ads"

export interface EpisodeFact {
  id: FactId
  label: string
  value: string
}

/** The lines of "Information", without those that nothing is known of. */
export function episodeFacts(
  episode: Pick<
    StoredEpisode,
    "publishedAt" | "durationSeconds" | "season" | "number" | "audioBytes"
  >,
  show: { title: string; author: string | null } | null,
  /** What the download takes on the phone, when there is one. */
  bytes?: number,
): EpisodeFact[] {
  const published =
    episode.publishedAt === null ? null : new Date(episode.publishedAt)
  const size = bytes ?? episode.audioBytes ?? 0
  const facts: EpisodeFact[] = [
    { id: "show", label: "Show", value: show?.title ?? "" },
    { id: "publisher", label: "Publisher", value: show?.author ?? "" },
    {
      id: "published",
      label: "Published",
      value:
        published === null || Number.isNaN(published.getTime())
          ? ""
          : `${MONTHS[published.getMonth()]} ${published.getDate()}, ${published.getFullYear()}`,
    },
    {
      id: "length",
      label: "Length",
      value: shortLength(episode.durationSeconds),
    },
    {
      id: "number",
      label: "Episode",
      value: [
        episode.season === null ? "" : `Season ${episode.season}`,
        episode.number === null ? "" : `Episode ${episode.number}`,
      ]
        .filter((part) => part !== "")
        .join(", "),
    },
    { id: "size", label: "Size", value: size > 0 ? formatStorage(size) : "" },
  ]
  return facts.filter((fact) => fact.value !== "")
}

/** The first letters of a name, for someone without a picture: "Ira Glass" is "IG". */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word))
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words
  return ends.map((word) => [...(word ?? "")][0]?.toUpperCase() ?? "").join("")
}
