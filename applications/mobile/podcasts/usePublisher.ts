// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useCallback, useEffect, useState } from "react"

import { cacheGet, cachePut } from "@/modules/podcasts/dbFeeds"
import { readableError } from "@/modules/podcasts/nativeError"
import {
  type Publisher,
  heldPublisher,
  loadPublisher,
} from "@/modules/podcasts/publisher"

import { type Query } from "./hooks"

const store = { cacheGet, cachePut }

type State = Query<Publisher> & { name: string }

const first = (name: string): State => {
  const held = heldPublisher(name)
  return held
    ? { name, data: held, loading: false, error: null }
    : { name, data: undefined, loading: true, error: null }
}

/**
 * Every show of one publisher, as Apple's directory has them. A kept answer is drawn at once, also
 * an old one, while a newer one is fetched. `retry` asks again.
 */
export function usePublisher(
  name: string,
): Query<Publisher> & { retry: () => void } {
  const [state, setState] = useState<State>(() => first(name))
  const [round, setRound] = useState(0)
  useEffect(() => {
    let current = true
    const show = (data: Publisher) => {
      if (current) setState({ name, data, loading: false, error: null })
    }
    loadPublisher(name, store, show).then(show, (cause: unknown) => {
      if (current)
        setState((before) => ({
          name,
          data: before.name === name ? before.data : undefined,
          loading: false,
          error: readableError(cause),
        }))
    })
    return () => {
      current = false
    }
  }, [name, round])
  const retry = useCallback(() => {
    setState((before) => ({ ...before, loading: true, error: null }))
    setRound((n) => n + 1)
  }, [])
  const { data, loading, error } = state.name === name ? state : first(name)
  return { data, loading, error, retry }
}
