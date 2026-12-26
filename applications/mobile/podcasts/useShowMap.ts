// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo } from "react"

import { type Show } from "@/modules/podcasts/library"

import { useShows } from "./hooks"

/** The followed shows by their id, for lists whose rows name a show. */
export function useShowMap(): ReadonlyMap<string, Show> {
  const shows = useShows().data
  return useMemo(
    () => new Map((shows ?? []).map((show) => [show.id, show])),
    [shows],
  )
}
