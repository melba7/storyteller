// LOFI-FORK: the listening stats of the Books section (see FORK.md).
import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"

import { Podcasts } from "@/modules/podcasts/index"

import { type BookStats, readBookStats } from "./bookStats"

/** The books' stats, read again whenever the page comes back to the front. */
export function useBookStats(): { stats: BookStats; load: () => void } {
  const [stats, setStats] = useState(() => readBookStats(null))
  const load = useCallback(() => {
    Podcasts?.getBookStats().then(
      (raw) => setStats(readBookStats(raw)),
      () => {},
    )
  }, [])
  useFocusEffect(load)
  return { stats, load }
}
