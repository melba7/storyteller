// LOFI-FORK: the podcasts section's Home and Up Next (see FORK.md).
//
// Pure rules for "ready for the ride": the line that says what of the playing episode and
// Up Next is on the phone, the plan that saves enough of it for a ride of a chosen length, and
// the ride length setting's choices.
import { shortLength } from "./lengths"

/** One episode of the playing episode and Up Next, as the rules need it. */
export type ReadyEntry = {
  id: string
  /** On the phone, on its way (queued or downloading), or neither (failed counts as neither). */
  state: "finished" | "downloading" | "none"
  /** The listener's own seconds left, at the speed; null when the length is not known. */
  secondsLeft: number | null
  /** False for an episode the phone can't download (a preview or an added file). Default true. */
  downloadable?: boolean
}

/** An episode of unknown length counts as this many seconds when planning a ride. */
const UNKNOWN_SECONDS = 20 * 60

const everyone = (
  playing: ReadyEntry | null,
  queue: readonly ReadyEntry[],
): ReadyEntry[] =>
  // The playing episode counts once, also in the moment it is still listed in Up Next.
  playing
    ? [playing, ...queue.filter((item) => item.id !== playing.id)]
    : [...queue]

const onPhone = (entries: readonly ReadyEntry[]) =>
  entries.filter((item) => item.state === "finished")

const secondsOf = (entries: readonly ReadyEntry[]) =>
  entries.reduce((sum, item) => sum + (item.secondsLeft ?? 0), 0)

/** How long one can listen to what is on the phone: the time that `readyLine` says, 0 for none. */
export function readySeconds(
  playing: ReadyEntry | null,
  queue: readonly ReadyEntry[],
): number {
  return secondsOf(onPhone(everyone(playing, queue)))
}

/**
 * The line under Up Next: "3 ready, one in the player · 1h 52m" (every episode on
 * the phone, not only the first ones, since with no signal the player jumps to the next downloaded
 * one). While others download it adds "· saving 2 more", or says "Saving 2 of 3" when none is
 * ready yet.
 * "Nothing saved yet" when none is on the phone, and nothing when there is nothing at all.
 * An unknown length counts as an episode but adds no minutes. With no connection nothing is
 * saving, so the saving part is left out. When `rideSeconds` is given and everything in Up Next
 * (saved or not) is shorter than the ride, the line ends with " · Up Next is shorter than your ride".
 */
export function readyLine(
  playing: ReadyEntry | null,
  queue: readonly ReadyEntry[],
  options: { offline?: boolean; rideSeconds?: number } = {},
): string {
  const all = everyone(playing, queue)
  if (all.length === 0) return ""
  const ready = onPhone(all)
  const saving = options.offline
    ? 0
    : all.filter((item) => item.state === "downloading").length
  const short =
    options.rideSeconds !== undefined &&
    all.reduce((sum, item) => sum + (item.secondsLeft ?? UNKNOWN_SECONDS), 0) <
      options.rideSeconds
      ? "Up Next is shorter than your ride"
      : ""
  if (ready.length === 0) {
    const first =
      saving > 0 ? `Saving ${saving} of ${all.length}` : "Nothing saved yet"
    return [first, short].filter((part) => part !== "").join(" · ")
  }
  // Up Next's own line counts only what is queued, so this one says what it counts besides. It then
  // leaves out the word "episodes", to stay one line in half of the open phone.
  const what =
    playing?.state !== "finished"
      ? `${ready.length === 1 ? "episode" : "episodes"} ready`
      : `ready, ${ready.length === 1 ? "the one" : "one"} in the player`
  return [
    `${ready.length} ${what}`,
    shortLength(secondsOf(ready)),
    saving > 0 ? `saving ${saving} more` : "",
    short,
  ]
    .filter((part) => part !== "")
    .join(" · ")
}

/**
 * The ids to download for a ride of `rideSeconds`, in order: the playing episode, then Up Next.
 * What is already on the phone or on its way counts toward the ride first; an episode that is
 * not is added until the total reaches the ride. An unknown length counts as 20 minutes. An
 * episode that can't be downloaded is passed over and counts for nothing.
 */
export function ridePlan(
  playing: ReadyEntry | null,
  queue: readonly ReadyEntry[],
  rideSeconds: number,
): string[] {
  const ids: string[] = []
  let total = 0
  for (const item of everyone(playing, queue)) {
    if (total >= rideSeconds) break
    if (item.state === "none" && item.downloadable === false) continue
    if (item.state === "none") ids.push(item.id)
    total += item.secondsLeft ?? UNKNOWN_SECONDS
  }
  return ids
}

/** The ride lengths Settings offers, in minutes. */
export const RIDE_CHOICES: readonly number[] = [30, 45, 60, 90, 120]
export const DEFAULT_RIDE_MINUTES = 60

/** The saved ride length; the default when nothing valid is saved. */
export function parseRideMinutes(saved: string | null): number {
  const minutes = Number(saved)
  return RIDE_CHOICES.includes(minutes) ? minutes : DEFAULT_RIDE_MINUTES
}
