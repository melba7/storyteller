// LOFI-FORK: the podcasts section's playlists (see FORK.md).
//
// Pure words and symbols for the playlist screens.
import { type SFSymbol } from "sf-symbols-typescript"

import { formatDuration } from "./library"
import { type PlaylistEntry } from "./manualPlaylist"
import { type Playlist } from "./playlists"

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

/** "1 episode", "3 episodes". */
export function episodeCount(count: number): string {
  return count === 1 ? "1 episode" : `${count} episodes`
}

/** A playlist row's second line: "12 episodes · Unplayed · Starred". The count waits until known. */
export function playlistLine(
  count: number | undefined,
  summary: string,
): string {
  return [count === undefined ? "" : episodeCount(count), summary]
    .filter((part) => part !== "")
    .join(" · ")
}

/** What a row of a hand-filled playlist says under its title: the show and the length. */
export function entryDetails(entry: PlaylistEntry): string {
  const { episode, show } = entry
  return [show?.title ?? "", formatDuration(episode.durationSeconds)]
    .filter((part) => part !== "")
    .join(" · ")
}

/** For VoiceOver on a playlist row. */
export function entryLabel(
  entry: PlaylistEntry,
  index: number,
  count: number,
): string {
  return [
    entry.episode.title,
    entryDetails(entry),
    `place ${index + 1} of ${count}`,
  ]
    .filter((part) => part !== "")
    .join(", ")
}
