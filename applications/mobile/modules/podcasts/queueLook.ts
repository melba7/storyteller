// LOFI-FORK: the podcasts section's Up Next rows (see FORK.md).
//
// Pure rules for a queue row, the way Apple's "Coming Up" list writes one: the grey line under
// the title (the publish date, then the length or the time left) and what can be done with the
// episode's download. The row itself is podcasts/QueueRow.tsx.
import { downloadLook, type DownloadAction } from "./downloads"
import { rowMeta } from "./episodeLook"
import type { DownloadInfo, UpNextItem } from "./index"
import { shortLength } from "./lengths"
import { ownTime } from "./listenSpeed"
import { isLocalEpisodeId } from "./localFiles"
import { dateWords } from "./playerSheet"
import { isPreviewId } from "./preview"

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]

/** Calendar days from `then` to `now` in the phone's time zone, whatever the clocks did. */
function daysBetween(then: Date, now: Date): number {
  const day = (date: Date) =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((day(now) - day(then)) / 86_400_000)
}

/**
 * The date on a queue row: "Today", "Yesterday", the weekday within a week, "November 17" this
 * year and "Nov 17, 2025" before that. Empty with no date.
 */
export function queueDateWords(
  publishedAt: number | null,
  now: number,
): string {
  if (publishedAt === null) return ""
  const date = new Date(publishedAt)
  if (Number.isNaN(date.getTime())) return ""
  const today = new Date(now)
  const age = daysBetween(date, today)
  if (age === 0) return "Today"
  if (age === 1) return "Yesterday"
  if (age > 1 && age < 7) return WEEKDAYS[date.getDay()] ?? ""
  if (date.getFullYear() === today.getFullYear()) {
    return dateWords(publishedAt, now)
  }
  return `${SHORT_MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

/**
 * How long the episode is ("13m"), or once it has been started what is left of it at its speed
 * ("8m left"). Empty when the length is not known or nothing is left.
 */
export function queueTimeWords(item: UpNextItem, speed = 1): string {
  const { duration, position } = item
  if (duration === null || duration === undefined || !(duration > 0)) return ""
  const started = position > 0
  const left = started ? duration - position : duration
  if (left <= 0) return ""
  if (!started) return shortLength(left)
  const text = shortLength(ownTime(left, speed))
  return text === "" ? "" : `${text} left`
}

/**
 * The grey line under a queue row's title. `episode` is the stored episode: undefined while it
 * is still being read, and null when the library does not have it, where the show's name takes
 * the date's place.
 */
export function queueMetaText(
  item: UpNextItem,
  episode: { publishedAt: number | null } | null | undefined,
  speed: number,
  now: number,
): string {
  const lead =
    episode === undefined
      ? ""
      : queueDateWords(episode?.publishedAt ?? null, now) || item.showTitle
  return [lead, queueTimeWords(item, speed)]
    .filter((part) => part !== "")
    .join(" · ")
}

/** A download's state in words for VoiceOver; empty when there is none. */
export function queueDownloadWords(
  state: DownloadInfo["state"] | undefined,
): string {
  const download = state && { episodeId: "", state, updatedAt: 0 }
  const meta = rowMeta({ state: "unplayed", length: "", queued: "", download })
  return meta.spoken[0] ?? ""
}

/**
 * What a queued episode's download entry does; null for a preview episode or an added file,
 * which have nothing to download or remove.
 */
export function queueDownloadAction(
  id: string,
  state: DownloadInfo["state"] | undefined,
): DownloadAction | null {
  if (isPreviewId(id) || isLocalEpisodeId(id)) return null
  const info = state && { episodeId: id, state, updatedAt: 0 }
  return downloadLook(info, "").action
}

/** The queued episode as a download takes it. An old queue item has no show, so `showId` helps. */
export function queueDownloadTarget(item: UpNextItem, showId?: string) {
  return {
    id: item.id,
    showId: item.showId || showId || "",
    title: item.title,
    audioUrl: item.url,
    audioType: item.type,
    imageUrl: item.artworkUrl ?? null,
  }
}
