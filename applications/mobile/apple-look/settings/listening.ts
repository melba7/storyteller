// LOFI-FORK: the time listened to podcasts and books, for Settings and its page Listening Stats
// (see FORK.md). Swift counts the seconds by day; this adds the two halves up and finds the words.
import { shortLength } from "@/modules/podcasts/lengths"
import { type DayBar, lastDays } from "@/modules/podcasts/stats"

/** Seconds by local day, "yyyy-MM-dd". */
export type Days = Readonly<Record<string, number>>

export function addDays(...all: Days[]): Record<string, number> {
  const sum: Record<string, number> = {}
  for (const days of all)
    for (const [day, seconds] of Object.entries(days))
      sum[day] = (sum[day] ?? 0) + seconds
  return sum
}

export type Period = {
  /** Seconds in the period, today included. */
  seconds: number
  /** Seconds in the same number of days before it. */
  before: number
  /** One bar for each day, the oldest first. */
  bars: DayBar[]
}

const total = (bars: DayBar[]) =>
  bars.reduce((sum, { seconds }) => sum + seconds, 0)

/** The last `count` days with today, and how they compare with the ones before. */
export function periodOf(days: Days, today: Date, count: number): Period {
  const bars = lastDays(days, today, count)
  const seconds = total(bars)
  return {
    seconds,
    before: total(lastDays(days, today, count * 2)) - seconds,
    bars,
  }
}

/** "50m more than the 7 days before", or null while there is nothing to compare with. */
export function comparison({ seconds, before, bars }: Period): string | null {
  if (before < 60) return null
  const than = `the ${bars.length} days before`
  const minutes = Math.round((seconds - before) / 60)
  if (minutes === 0) return `As much as ${than}`
  return `${shortLength(Math.abs(minutes) * 60)} ${minutes > 0 ? "more" : "less"} than ${than}`
}

const NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const

function weekday({ key }: Pick<DayBar, "key">): (typeof NAMES)[number] {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number)
  return NAMES[new Date(year, month - 1, day).getDay()] ?? NAMES[0]
}

/** What stands under a bar: the day's letter in a week, a date now and then in a month. */
export function underBar(bar: DayBar, count: number): string {
  if (count <= 7) return weekday(bar).charAt(0)
  return bar.showLabel ? bar.label : ""
}

/** "Tuesday, Dec 22", for the day that was tapped. */
export function dayWords(bar: DayBar): string {
  return `${weekday(bar)}, ${bar.label}`
}
