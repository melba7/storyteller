// Reads what film-frames says about a film of the simulator's screen and turns it into the
// numbers of speed.sh: how long after a touch the page was there and stood still, and how many
// pictures a scroll dropped. The functions are pure, so they have tests.
//
//   node speed-read.mjs touches FRAMES.txt         one line per touch: "FIRST PAGE STILL" (ms)
//   node speed-read.mjs change FRAMES.txt          the same, counted from the first change
//   node speed-read.mjs light FRAMES.txt           the same, counted from when the screen came on
//   node speed-read.mjs scroll FRAMES.txt SECONDS  one line per touch: "PICTURES DROPPED LONGEST"
//   node speed-read.mjs median 410 380 455         "MEDIAN LOWEST HIGHEST"
import { readFileSync } from "node:fs"
import { argv, exit, stdout } from "node:process"
import { pathToFileURL } from "node:url"

/** A change smaller than this part of the screen is the film's grain, not the app. */
export const MOVES = 0.002
/** The page counts as there when no more than this part of the screen differs from its end. */
export const PAGE = 0.1
/** It stands still when no more than this part differs from its end. */
export const STILL = 0.004

/** film-frames' lines as pictures, in the order of their time. */
export function parse(text) {
  return text
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number))
    .filter((n) => n.length >= 4 && n.every(Number.isFinite))
    .map(([t, changed, unlike, touch]) => ({
      t,
      changed,
      unlike,
      touch: touch === 1,
    }))
    .sort((a, b) => a.t - b.t)
}

/** The film cut at its touches: each part starts with the picture of a touch. */
export function parts(frames) {
  const cut = []
  for (const frame of frames) {
    if (frame.touch) cut.push([])
    if (cut.length > 0) cut[cut.length - 1].push(frame)
  }
  return cut
}

const ms = (seconds) => Math.round(seconds * 1000)

/**
 * For one part of a film that starts at `from` (seconds): when the screen first moved, when the
 * page was there, and when it stood still, in milliseconds after `from`. A picture counts as the
 * page, or as still, only when every later picture of the part does too. Null: it never did.
 */
export function settle(part, from = part[0]?.t ?? 0) {
  const after = part.filter((frame) => frame.t >= from)
  const moved = after.find((frame) => frame.changed > MOVES)
  const since = (limit) => {
    let at = null
    for (let i = after.length - 1; i >= 0 && after[i].unlike <= limit; i--)
      at = after[i].t
    return at === null ? null : ms(at - from)
  }
  return {
    first: moved ? ms(moved.t - from) : null,
    page: since(PAGE),
    still: since(STILL),
  }
}

/** The same for a film without a touch: counted from the first picture in which the screen moved. */
export function settleFromChange(frames) {
  const moved = frames.find((frame) => frame.changed > MOVES)
  return moved
    ? settle(frames, moved.t)
    : { first: null, page: null, still: null }
}

/**
 * For a film of a screen that was off: a film has one picture from its start and no more until
 * the screen comes on, so the time counts from the film's second picture, the light.
 */
export function settleFromLight(frames) {
  return frames.length > 1
    ? settle(frames, frames[1].t)
    : { first: null, page: null, still: null }
}

/**
 * A finger that moves makes every picture differ, so a gap between two pictures of the first
 * `seconds` of a part is pictures that were dropped: how many pictures there were, how many were
 * missing at `hz` pictures a second, and the longest gap in milliseconds.
 */
export function dropped(part, seconds, hz = 60) {
  const from = part[0]?.t ?? 0
  const during = part.filter((frame) => frame.t <= from + seconds)
  let missing = 0
  let longest = 0
  for (let i = 1; i < during.length; i++) {
    const gap = during[i].t - during[i - 1].t
    missing += Math.max(0, Math.round(gap * hz) - 1)
    longest = Math.max(longest, gap)
  }
  return { pictures: during.length, dropped: missing, longest: ms(longest) }
}

/** The middle value, the lowest and the highest. Values that are not numbers are left out. */
export function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  const half = Math.floor(sorted.length / 2)
  const middle =
    sorted.length % 2
      ? sorted[half]
      : Math.round((sorted[half - 1] + sorted[half]) / 2)
  return {
    median: middle,
    lowest: sorted[0],
    highest: sorted[sorted.length - 1],
  }
}

const word = (value) => (value === null ? "never" : String(value))

if (import.meta.url === pathToFileURL(argv[1] ?? "").href) {
  const [what, ...rest] = argv.slice(2)
  if (what === "median") {
    const found = median(rest.map(Number))
    stdout.write(
      `${found ? `${found.median} ${found.lowest} ${found.highest}` : "none none none"}\n`,
    )
    exit(0)
  }
  let frames
  try {
    frames = parse(readFileSync(rest[0], "utf8"))
  } catch {
    console.error(`${rest[0]} cannot be read.`)
    exit(2)
  }
  if (what === "touches") {
    for (const part of parts(frames)) {
      const { first, page, still } = settle(part)
      stdout.write(`${word(first)} ${word(page)} ${word(still)}\n`)
    }
  } else if (what === "change" || what === "light") {
    const { first, page, still } =
      what === "change" ? settleFromChange(frames) : settleFromLight(frames)
    stdout.write(`${word(first)} ${word(page)} ${word(still)}\n`)
  } else if (what === "scroll") {
    for (const part of parts(frames)) {
      const found = dropped(part, Number(rest[1]))
      stdout.write(`${found.pictures} ${found.dropped} ${found.longest}\n`)
    }
  } else {
    console.error("Say touches, change, light, scroll or median.")
    exit(2)
  }
}
