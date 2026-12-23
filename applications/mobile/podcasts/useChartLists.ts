// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useFocusEffect } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"

import {
  type ChartListUpdate,
  type ListState,
  applyListEvent,
  initialListStates,
  listsToRead,
  loadChartGroups,
  noteSaves,
  startListStates,
  withList,
} from "@/modules/podcasts/chartBatch"
import { cacheGet, cachePut } from "@/modules/podcasts/dbFeeds"
import {
  EPISODES_CHART,
  type EpisodesState,
  type EpisodesUpdate,
  applyEpisodesEvent,
  loadTopEpisodes,
} from "@/modules/podcasts/topEpisodes"

const store = noteSaves({ cacheGet, cachePut })

/** A show list's state, or the episode list's (it holds `episodes` where the others hold `shows`). */
export type ChartListStates = Record<string, ListState | EpisodesState>

/**
 * Loads the chart lists with these ids and holds each one's state. Nothing starts until
 * `enabled` (Home and New wait for the followed shows, because they decide the order). Two
 * pages asking for the same list together fetch it once: `loadChartGroups` shares one
 * in-flight promise per list. The episode list (`EPISODES_CHART`) has its own loader and
 * its state sits among the others. `retry()` asks again (also whenever the tab regains focus); lists that are fresh cost no request.
 * Coming back to the page retries without skeletons, and reads only the lists that need it.
 */
export function useChartLists(ids: string[], enabled: boolean) {
  const key = ids.join(",")
  // A list the phone already holds (read while the app started) is ready on the first frame.
  const [states, setStates] = useState<ChartListStates>(() =>
    initialListStates(ids),
  )
  // `skeletons` is false for a retry on focus: missing lists then stay missing meanwhile.
  const [round, setRound] = useState({ n: 0, skeletons: true })
  // The states as last drawn, for a round to see which lists it needs.
  const drawn = useRef(states)
  useEffect(() => {
    drawn.current = states
  }, [states])

  useEffect(() => {
    if (!enabled || key === "") return
    let current = true
    // A list that was missing gets another try; it shows its skeleton again only when the
    // person asked (pull to refresh), not when the page was merely returned to.
    setStates((before) =>
      startListStates(before, key.split(","), round.skeletons),
    )
    const onList = (id: string, update: ChartListUpdate) => {
      if (!current) return
      setStates((before) =>
        withList(before, id, (old) => applyListEvent(old as ListState, update)),
      )
    }
    const ids = key.split(",")
    const all = round.skeletons ? ids : listsToRead(drawn.current, ids)
    const onEpisodes = (update: EpisodesUpdate) => {
      if (!current) return
      setStates((before) =>
        withList(before, EPISODES_CHART, (old) =>
          applyEpisodesEvent(old as EpisodesState, update),
        ),
      )
    }
    if (all.includes(EPISODES_CHART)) {
      loadTopEpisodes(store, onEpisodes).catch(() => {})
    }
    loadChartGroups(
      all.filter((id) => id !== EPISODES_CHART),
      store,
      (id, update) => onList(id, update),
    ).catch(() => {})
    return () => {
      current = false
    }
  }, [key, enabled, round])

  const retry = useCallback(
    () => setRound((r) => ({ n: r.n + 1, skeletons: true })),
    [],
  )
  const retryQuietly = useCallback(
    () => setRound((r) => ({ n: r.n + 1, skeletons: false })),
    [],
  )
  // Coming back to the tab asks again, so a list that failed on a bad connection is tried
  // once more; fresh lists cost no request. The first focus is the page opening, which loads.
  const opened = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (opened.current) retryQuietly()
      opened.current = true
    }, [retryQuietly]),
  )
  return { states, retry }
}
