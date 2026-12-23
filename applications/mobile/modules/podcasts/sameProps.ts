// LOFI-FORK: the podcasts section's row comparison (see FORK.md).
//
// An episode row on a long list is memoized. Every time the library is read again the
// screens get new objects, so an episode with the same fields arrives as a new object and
// `memo`'s own comparison would see a change in every row. This compares data field by
// field instead. It looks at every field both sides have, so a field nobody thought of can
// only make two rows differ (one draw too many) and never make them equal (a stale row).

/** How deep into nested data it looks. Deeper than this counts as different. */
const MAX_DEPTH = 6

const DAY_MS = 24 * 60 * 60 * 1000

function isPlain(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function fieldsOf(value: object): (string | symbol)[] {
  return Reflect.ownKeys(value)
}

/**
 * True when both sides are the same value (`Object.is`) or are plain data, arrays and plain
 * objects, that hold the same values in every field. A function, a date, a map or any other
 * object is the same only when it is the very same one.
 */
export function sameData(a: unknown, b: unknown, depth = 0): boolean {
  if (Object.is(a, b)) return true
  if (depth >= MAX_DEPTH) return false
  if (typeof a !== "object" || typeof b !== "object") return false
  if (a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false
    if (a.length !== b.length) return false
    return a.every((item, at) => sameData(item, b[at], depth + 1))
  }
  if (!isPlain(a) || !isPlain(b)) return false
  const keys = fieldsOf(a)
  if (keys.length !== fieldsOf(b).length) return false
  return keys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      sameData(
        (a as Record<string | symbol, unknown>)[key],
        (b as Record<string | symbol, unknown>)[key],
        depth + 1,
      ),
  )
}

/** For `memo`: the props of two draws are the same when every prop holds the same data. */
export function sameProps<P extends object>(before: P, after: P): boolean {
  return sameData(before, after)
}

/**
 * Whether `dateWords` says "5m ago" or "3h ago" for an episode, which is true for its first
 * day and changes as time passes, so a row that says it cannot be skipped.
 */
export function saysTimeAgo(publishedAt: number | null, now: number): boolean {
  if (publishedAt === null) return false
  const age = now - publishedAt
  return age >= 0 && age < DAY_MS
}

/**
 * Whether an episode's date words may be out of date on a row drawn earlier: it is under two
 * days old. The words are "23h ago" for the first day and a date after it, but a row is
 * compared only when new props arrive, so one drawn at 23 h 50 m would keep "23h ago" for hours
 * past its 24th if this stopped at one day. A second day makes the window longer than the time
 * such a label can stay stale.
 */
export function mayHaveOldDateWords(
  publishedAt: number | null,
  now: number,
): boolean {
  return saysTimeAgo(publishedAt, now) || saysTimeAgo(publishedAt, now - DAY_MS)
}

/**
 * For the memo of an episode row: the props are the same, and the row's date words cannot be
 * out of date (a new episode draws with its list while that is still counting, and for a day
 * after, until the words have turned into a date).
 */
export function sameRowProps<
  P extends { episode: { publishedAt: number | null } },
>(before: P, after: P, now: number = Date.now()): boolean {
  return (
    !mayHaveOldDateWords(after.episode.publishedAt, now) &&
    sameProps(before, after)
  )
}

const MINUTE_MS = 60 * 1000

/**
 * The time rounded up to the minute, for words like "5m ago" that a memo keeps. A read that
 * found the same rows keeps the very same objects, so a memo on the rows alone would keep its
 * words for ever; with this among its inputs the words are worked out again once a minute
 * has passed, at the next draw.
 */
export function minuteNow(now: number = Date.now()): number {
  return Math.ceil(now / MINUTE_MS) * MINUTE_MS
}
