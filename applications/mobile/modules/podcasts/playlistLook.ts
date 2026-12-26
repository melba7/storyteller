// LOFI-FORK: the podcasts section's playlists (see FORK.md).
//
// Pure words and symbols for the playlist screens.
import { type SFSymbol } from "sf-symbols-typescript"

import { downloadLook } from "./downloads"
import { type DownloadInfo } from "./index"
import { shortLength, spokenLength } from "./lengths"
import { type StoredEpisode } from "./library"
import { type PlaylistEntry } from "./manualPlaylist"
import { type Playlist } from "./playlists"
import { queueDateWords } from "./queueLook"

/** A playlist's symbol: a list for one filled by hand, else what its rules ask for first. */
export function playlistSymbol({
  kind,
  rules,
}: Pick<Playlist, "kind" | "rules">): SFSymbol {
  if (kind === "manual") return "music.note.list"
  if (rules.starredOnly) return "star"
  if (rules.played.length === 1 && rules.played[0] === "inProgress") {
    return "play.circle"
  }
  if (rules.shorterThan !== null) return "timer"
  if (rules.longerThan !== null) return "hourglass"
  if (rules.release !== "any") return "sparkles"
  return "dot.radiowaves.right"
}

/** The parts that say something, with a dot between them. */
function joined(parts: readonly string[]): string {
  return parts.filter((part) => part !== "").join(" · ")
}

/** "1 episode", "3 episodes". */
export function episodeCount(count: number): string {
  return count === 1 ? "1 episode" : `${count} episodes`
}

/**
 * The line of facts under a list's title: "12 episodes · 8h 5m". Lengths that are not known are
 * left out, and so is the whole line of an empty list.
 */
export function listFacts(
  episodes: readonly Pick<StoredEpisode, "durationSeconds">[],
): string {
  if (episodes.length === 0) return ""
  const seconds = episodes.reduce(
    (sum, { durationSeconds }) => sum + Math.max(0, durationSeconds ?? 0),
    0,
  )
  return joined([episodeCount(episodes.length), shortLength(seconds)])
}

/** The same for the bookmarks: "7 bookmarks · 3 episodes". */
export function bookmarkFacts(count: number, episodes: number): string {
  if (count === 0) return ""
  return joined([
    count === 1 ? "1 bookmark" : `${count} bookmarks`,
    episodeCount(episodes),
  ])
}

/** The same for what is on the phone: "13 episodes · 713 MB". */
export function downloadFacts(count: number, storage: string): string {
  return count === 0 ? "" : joined([episodeCount(count), storage])
}

/**
 * The downloads that the page Downloaded can draw. While it reads its episodes again the rows of the
 * last read stay up, and a download that has just begun is not among those yet: only one whose
 * episode was looked for, and not found, has left the library.
 */
export function downloadRows(
  list: readonly DownloadInfo[],
  found: Pick<ReadonlySet<string>, "has">,
  lookedFor: readonly string[],
): DownloadInfo[] {
  const looked = new Set(lookedFor)
  return list.filter(
    ({ episodeId }) => found.has(episodeId) || looked.has(episodeId),
  )
}

/**
 * The grey line over a downloaded episode's title: "Played" as on every list, the date as in Up
 * Next, and at its end the size, or how far its download is, or why it failed. Of an episode that
 * left the library only that end is known.
 */
export function downloadLine(
  episode: Pick<StoredEpisode, "publishedAt" | "played"> | undefined,
  info: DownloadInfo,
  now: number,
): string {
  return joined([
    episode?.played ? "Played" : "",
    queueDateWords(episode?.publishedAt ?? null, now),
    downloadLook(info, "").status,
  ])
}

/** A playlist row's second line: "12 episodes · Unplayed · Starred". The count waits until known. */
export function playlistLine(
  count: number | undefined,
  summary: string,
): string {
  return joined([count === undefined ? "" : episodeCount(count), summary])
}

/** What a row of a hand-filled playlist says under its title, as a row of Up Next does. */
export function entryDetails(
  { episode }: PlaylistEntry,
  now: number,
  write = shortLength,
): string {
  return joined([
    queueDateWords(episode.publishedAt, now),
    write(episode.durationSeconds),
  ])
}

/** For VoiceOver on a playlist row: with the show, which is seen on the cover. */
export function entryLabel(
  entry: PlaylistEntry,
  index: number,
  count: number,
  now: number,
): string {
  return [
    entry.episode.title,
    entry.show?.title ?? "",
    entryDetails(entry, now, spokenLength),
    `place ${index + 1} of ${count}`,
  ]
    .filter((part) => part !== "")
    .join(", ")
}
