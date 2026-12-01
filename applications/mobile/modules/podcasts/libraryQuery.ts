// LOFI-FORK: the podcasts section's library reads (see FORK.md).

export type Query<T> = {
  data: T | undefined
  loading: boolean
  error: string | null
}

/** A finished read and the key it was made for. */
export type KeyedQuery<T> = Query<T> & { key: string }

/** The keys of the reads the app makes ready while it starts (see warmUp.ts). */
export const LIBRARY_KEYS = {
  shows: "shows",
  showActivity: "show-activity",
  upNextShelf: "home-up-next",
  showPlays: "home-plays",
  showDates: "home-dates",
  latest: "latest",
} as const

// The last read of each of the first screen's keys, so it shows what the library held a
// moment ago at once (at launch, after the warm-up, or opened again) while it reads again.
// Other keys are not kept: a page that saves what it shows must start from a fresh read.
const kept = new Map<string, unknown>()
const KEPT_KEYS = new Set<string>(Object.values(LIBRARY_KEYS))

/** Keeps a finished read of one of `LIBRARY_KEYS` for the next screen that asks for it. */
export function rememberRead(key: string, data: unknown): void {
  if (KEPT_KEYS.has(key)) kept.set(key, data)
}

/** For tests: forget every kept read. */
export function forgetReads(): void {
  kept.clear()
}

/** What a screen starts with: the kept read of this key, else loading. */
export function firstState<T>(key: string): KeyedQuery<T> {
  return kept.has(key)
    ? { key, data: kept.get(key) as T, loading: false, error: null }
    : { key, data: undefined, loading: true, error: null }
}

/**
 * What a screen shows for `key`. A read made for another key (the page before, or the
 * empty placeholder read while an id was still unknown) is not this key's answer, so the
 * screen shows this key's kept read, or loading, instead of the old rows or a wrong
 * "nothing here".
 */
export function queryForKey<T>(state: KeyedQuery<T>, key: string): Query<T> {
  if (state.key !== key) {
    const { data, loading, error } = firstState<T>(key)
    return { data, loading, error }
  }
  return { data: state.data, loading: state.loading, error: state.error }
}
