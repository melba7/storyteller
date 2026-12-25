// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useRef, useState } from "react"

import { readableError } from "@/modules/podcasts/nativeError"
import { searchPending } from "@/modules/podcasts/searchPending"

export type SearchState<T> = {
  results: T[]
  searching: boolean
  error: string | null
}

/**
 * Runs `search` for the words typed, after a short pause in typing. An answer that comes
 * back after newer words were typed is thrown away. Nothing runs for empty words. `retry` asks
 * once more for the same words.
 */
export function useDebouncedSearch<T>(
  term: string,
  search: (term: string) => Promise<T[]>,
  delayMs: number,
): SearchState<T> & { retry: () => void } {
  // `ran` is the words the last finished search was for.
  const [state, setState] = useState<SearchState<T> & { ran: string }>({
    results: [],
    searching: false,
    error: null,
    ran: "",
  })
  const [round, setRound] = useState(0)
  const latest = useRef(0)
  const searchRef = useRef(search)
  searchRef.current = search

  useEffect(() => {
    const trimmed = term.trim()
    const run = ++latest.current
    if (trimmed === "") {
      setState({ results: [], searching: false, error: null, ran: "" })
      return
    }
    setState((old) => ({ ...old, searching: true }))
    const timer = setTimeout(() => {
      searchRef.current(trimmed).then(
        (results) => {
          if (run === latest.current) {
            setState({ results, searching: false, error: null, ran: trimmed })
          }
        },
        (cause: unknown) => {
          if (run === latest.current) {
            setState({
              results: [],
              searching: false,
              error: readableError(cause),
              ran: trimmed,
            })
          }
        },
      )
    }, delayMs)
    return () => clearTimeout(timer)
  }, [term, delayMs, round])

  return {
    results: state.results,
    searching: state.searching || searchPending(term, state.ran),
    error: state.error,
    retry: () => setRound((old) => old + 1),
  }
}
