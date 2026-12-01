// LOFI-FORK: the podcasts section's library reads (see FORK.md).

export type Query<T> = {
  data: T | undefined
  loading: boolean
  error: string | null
}

/** A finished read and the key it was made for. */
export type KeyedQuery<T> = Query<T> & { key: string }

/**
 * What a screen shows for `key`. A read made for another key (the page before, or the
 * empty placeholder read while an id was still unknown) is not this key's answer, so the
 * screen shows loading instead of the old rows or a wrong "nothing here".
 */
export function queryForKey<T>(state: KeyedQuery<T>, key: string): Query<T> {
  if (state.key !== key) return { data: undefined, loading: true, error: null }
  return { data: state.data, loading: state.loading, error: state.error }
}
