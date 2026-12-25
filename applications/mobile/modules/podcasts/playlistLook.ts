// LOFI-FORK: the podcasts section's playlists (see FORK.md).
//
// Pure words and symbols for the playlist screens.
import { type SFSymbol } from "sf-symbols-typescript"

import { MAC_MARKS, adsStatus } from "./ads"
import { downloadLook } from "./downloads"
import { type AdsInfo, type DownloadInfo, type TranscriptInfo } from "./index"
import { shortLength, spokenLength } from "./lengths"
import { type StoredEpisode } from "./library"
import { type PlaylistEntry } from "./manualPlaylist"
import { type Playlist } from "./playlists"
import { queueDateWords } from "./queueLook"
import { transcriptStatus } from "./transcripts"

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
 * The one line under a downloaded episode's title: "17h ago · 49 MB · 2 ads found". It has room for
 * one thing more than date and size, in short words. While something is still under way, or has gone
 * wrong, the date gives its room to that.
 */
export function downloadLine(
  date: string,
  info: DownloadInfo,
  transcript: TranscriptInfo | undefined,
  ads: AdsInfo | undefined,
): string {
  const { status } = downloadLook(info, "")
  if (info.state !== "downloaded") return joined([date, status])
  const words = transcriptStatus(transcript)
  // What is known about the ads comes from the transcript, so it says that one is there too.
  const found = transcript?.state === "done" ? adsStatus(ads) : ""
  if (found === MAC_MARKS) return joined([date, status, "Mac's marks"])
  if (found !== "") {
    const known = ads?.state === "found" || ads?.state === "noAds"
    return joined([known ? date : "", status, found])
  }
  return transcript?.state === "done"
    ? joined([date, status, "Transcript"])
    : joined([words === "" ? date : "", status, words])
}

/** The first four different covers of a list, for its picture. */
export function fourCovers(covers: Iterable<string | null>): string[] {
  const found = new Set<string>()
  for (const cover of covers) {
    if (cover !== null) found.add(cover)
    if (found.size === 4) break
  }
  return [...found]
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
