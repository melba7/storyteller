// LOFI-FORK: the listening of both halves of the app, read together (see FORK.md).
import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"

import { type BookStats, readBookStats } from "@/lofi/bookStats"
import { Podcasts } from "@/modules/podcasts/index"
import { type Stats } from "@/modules/podcasts/stats"
import { getStats } from "@/modules/podcasts/statsNative"

export type Listening = { podcasts: Stats; books: BookStats }

/** Null until both are read, and read again whenever the page comes back to the front. */
export function useListening() {
  const [listening, setListening] = useState<Listening | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    if (Podcasts === null) return
    setFailed(false)
    Promise.all([getStats(), Podcasts.getBookStats()]).then(
      ([podcasts, books]) =>
        setListening({ podcasts, books: readBookStats(books) }),
      () => setFailed(true),
    )
  }, [])
  useFocusEffect(load)
  return { listening, failed, load }
}
