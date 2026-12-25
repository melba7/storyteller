// LOFI-FORK: what an episode's page says and how it is laid out (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure, so it is tested without a phone. The sizes are Apple Podcasts' on Mo's iPhone Duo.
import { formatStorage } from "./downloads"
import { capsuleLook, dateWords, seasonEpisode } from "./episodeRowLook"
import { shortLength } from "./lengths"
import { type StoredEpisode } from "./library"

/** The picture beside a list and on the open phone upright, on other phones, and on their side. */
const LARGE = 300
const MIDDLE = 200
const SMALL = 160
/** A window lower than this is a phone on its side. */
const LOW = 500
/** One as wide as this is the open phone's, upright. */
const WIDE = 600

/** Where the picture starts under the glass's upper edge when the bar's buttons stand at the side. */
const TOP = 36
/** And under the bar where they stand at the top. */
const UNDER_BAR = 10

/** How large the episode's picture is, and how far from the window's upper edge it starts. */
export function episodeTop(
  room: { width: number; height: number },
  /** It stands in the left half of the open phone, beside a list. */
  beside: boolean,
  bar: { height: number; atSide: boolean },
): { side: number; top: number } {
  const large = beside || room.width >= WIDE
  return {
    side: room.height < LOW ? SMALL : large ? LARGE : MIDDLE,
    top: bar.atSide ? TOP : bar.height + UNDER_BAR,
  }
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
