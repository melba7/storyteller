// LOFI-FORK: the podcasts section's ad skipping results (see FORK.md).
//
// The "Ad skipping results" page: what the phone skipped (totals, then a row for each show) and
// what the Mac taught it. These are the rules for the words; Swift counts (`getAdTally`) and
// keeps what is installed (`getTeachingState`). Nothing here needs the native module.
import { summedLength } from "./lengths"
import { isPreviewId } from "./preview"
import type { TeachingState } from "./teaching"

/** What the phone counted for one show. */
export type ShowTally = {
  skipped: number
  undone: number
  trimmed: number
  missed: number
  /** Seconds of audio the skips saved. */
  seconds: number
}

export const NO_LONGER_FOLLOWED = "A show you no longer follow"
const PREVIEWED = "A show you previewed"
const YOUR_FILES = "Your files"

/** What a tally's id stands for when it is not a followed show. */
function unfollowedName(id: string): string {
  if (id === "") return YOUR_FILES
  if (isPreviewId(id)) return PREVIEWED
  return NO_LONGER_FOLLOWED
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : 0
}

function seconds(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0
}

/** The tally by show id, from the native JSON text. Anything it cannot read is left out. */
export function parseTally(text: string | null): Record<string, ShowTally> {
  let value: unknown
  try {
    value = JSON.parse(text ?? "")
  } catch {
    return {}
  }
  if (!isRecord(value) || !isRecord(value["shows"])) return {}
  const tally: Record<string, ShowTally> = {}
  for (const [id, entry] of Object.entries(value["shows"])) {
    if (!isRecord(entry)) continue
    tally[id] = {
      skipped: count(entry["skipped"]),
      undone: count(entry["undone"]),
      trimmed: count(entry["trimmed"]),
      missed: count(entry["missed"]),
      seconds: seconds(entry["seconds"]),
    }
  }
  return tally
}

/** A number as one reads it: 1,204. */
const counted = (n: number) => n.toLocaleString("en-US")

/** How often ad skipping passed: skips that stood, out of every skip and every missed ad. */
export type PassRate = { passed: number; total: number; percent: number }

/** The listening pass rate for a tally, or null when nothing was skipped or missed. */
export function passRate(
  t: Pick<ShowTally, "skipped" | "undone" | "trimmed" | "missed">,
): PassRate | null {
  const total = t.skipped + t.missed
  if (total <= 0) return null
  const passed = Math.max(0, t.skipped - t.undone - t.trimmed)
  return {
    passed,
    total,
    percent: Math.min(100, Math.round((passed / total) * 100)),
  }
}

export const PASS_NOTE =
  "A skip you took back or trimmed, or an ad you marked as missed, counts as wrong."

export type ResultTotal = {
  key: "passed" | "skipped" | "saved" | "undone" | "missed"
  label: string
  value: string
  /** What the value was counted from. */
  line?: string
}

export type ResultRow = {
  key: string
  title: string
  /** What the list is ordered by: "9 wrong", or "" for none. */
  wrong: string
  /** What that was counted from: "148 skipped · 5 taken back, 4 missed". */
  line: string
}

export type AdResults = {
  totals: ResultTotal[]
  /** The sentence that says what the pass line counts. */
  passNote: string
  rows: ResultRow[]
  /** The phone has skipped nothing yet, and nothing was marked as missed. */
  empty: boolean
}

/** How many were wrong, as `PASS_NOTE` counts them. */
const wrongs = (t: ShowTally) => t.undone + t.trimmed + t.missed

/** "148 skipped · 5 taken back, 4 missed", or "71 skipped" for a show with nothing wrong. */
function rowLine(t: ShowTally): string {
  const parts = [
    ...(t.undone > 0 ? [`${counted(t.undone)} taken back`] : []),
    ...(t.trimmed > 0 ? [`${counted(t.trimmed)} trimmed`] : []),
    ...(t.missed > 0 ? [`${counted(t.missed)} missed`] : []),
  ].join(", ")
  return [`${counted(t.skipped)} skipped`, parts].filter(Boolean).join(" · ")
}

/**
 * The totals and the rows. A show with nothing skipped, taken back or missed is left out.
 * The shows with the most wrong come first, then the most skipped, then by title. A show that is
 * not in `shows` any more is "A show you no longer follow"; a previewed show and the added files
 * have their own names.
 */
export function resultsFor(
  tally: Readonly<Record<string, ShowTally>>,
  shows: readonly { id: string; title: string }[],
): AdResults {
  const titles = new Map(shows.map((show) => [show.id, show.title]))
  const listed = Object.entries(tally)
    .filter(([, t]) => t.skipped + t.undone + t.missed > 0)
    .map(([id, t]) => ({ id, t, title: titles.get(id) ?? unfollowedName(id) }))
    .sort(
      (a, b) =>
        wrongs(b.t) - wrongs(a.t) ||
        b.t.skipped - a.t.skipped ||
        a.title.localeCompare(b.title),
    )
  const sum = (pick: (t: ShowTally) => number) =>
    Object.values(tally).reduce((total, t) => total + pick(t), 0)
  const pass = passRate({
    skipped: sum((t) => t.skipped),
    undone: sum((t) => t.undone),
    trimmed: sum((t) => t.trimmed),
    missed: sum((t) => t.missed),
  })
  return {
    totals: [
      ...(pass === null
        ? []
        : [
            {
              key: "passed" as const,
              label: "Ads It Got Right",
              value: `${pass.percent}%`,
              line: `${counted(pass.passed)} of ${counted(pass.total)}`,
            },
          ]),
      {
        key: "skipped",
        label: "Ads Skipped",
        value: counted(sum((t) => t.skipped)),
      },
      {
        key: "saved",
        label: "Time Saved",
        value: summedLength(sum((t) => t.seconds)),
      },
      {
        key: "undone",
        label: "Skips You Took Back",
        value: counted(sum((t) => t.undone)),
      },
      {
        key: "missed",
        label: "Ads It Missed",
        value: counted(sum((t) => t.missed)),
      },
    ],
    passNote: PASS_NOTE,
    rows: listed.map(({ id, t, title }) => ({
      key: id,
      title,
      wrong: wrongs(t) > 0 ? `${counted(wrongs(t))} wrong` : "",
      line: rowLine(t),
    })),
    empty: listed.length === 0,
  }
}

// MARK: What the Mac taught

const DAY_MS = 24 * 60 * 60 * 1000

/** "today", "yesterday" or "12 days ago" for a time (text or milliseconds); null when unreadable. */
export function agoText(
  when: string | number | null,
  now: number,
): string | null {
  const at = typeof when === "string" ? Date.parse(when) : when
  if (at === null || !Number.isFinite(at)) return null
  const days = Math.floor((now - at) / DAY_MS)
  if (days <= 0) return "today"
  return days === 1 ? "yesterday" : `${days} days ago`
}

export type MacLine = { key: string; label: string; text: string }

export type MacSection = {
  lines: MacLine[]
  /** What to say when the Mac has taught nothing, else null. */
  empty: { title: string; text: string } | null
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** One line for each thing the Mac taught, or the sentence that says it has taught nothing. */
export function macSection(state: TeachingState, now: number): MacSection {
  const lines: MacLine[] = []
  const { model } = state
  if (model !== null) {
    const ago = agoText(model.writtenAt, now)
    const from = `From ${plural(model.episodes, "episode", "episodes")}${ago ? `, ${ago}` : ""}.`
    const right =
      model.precision === null
        ? ""
        : ` Right ${Math.round(model.precision * 100)} times in 100 on episodes it never saw.`
    lines.push({ key: "model", label: "Small Model", text: from + right })
  }
  if (state.library > 0) {
    lines.push({
      key: "library",
      label: "Known Ads",
      text: `${state.library} ads it has heard before`,
    })
  }
  if (state.habits > 0) {
    lines.push({
      key: "habits",
      label: "How Shows Start",
      text: `Knows how ${state.habits} shows usually start`,
    })
  }
  if (state.sounds > 0) {
    lines.push({
      key: "sounds",
      label: "Ad Sounds",
      text: `${plural(state.sounds, "sound", "sounds")} it listens for`,
    })
  }
  return {
    lines,
    empty:
      lines.length > 0
        ? null
        : {
            title: "Nothing from Your Mac Yet",
            text: "Your phone still skips ads by itself.",
          },
  }
}
