// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo, useSyncExternalStore } from "react"

import type { DownloadMap } from "@/modules/podcasts/downloads"
import type { UpNextItem } from "@/modules/podcasts/index"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { isPreviewId } from "@/modules/podcasts/preview"
import { type ReadyEntry, readyLine, ridePlan } from "@/modules/podcasts/ready"

import { done } from "./haptics"
import { useOffline } from "./useConnection"
import { useDownloadMap, pressDownload } from "./useDownloads"
import { useRideMinutes } from "./useRide"
import { useUpNext } from "./useUpNext"

function stateOf(map: DownloadMap, id: string): ReadyEntry["state"] {
  const state = map[id]?.state
  if (state === "downloaded") return "finished"
  return state === "queued" || state === "downloading" ? "downloading" : "none"
}

function itemEntry(item: UpNextItem, map: DownloadMap): ReadyEntry {
  const left =
    item.duration && item.duration > 0
      ? Math.max(0, item.duration - Math.max(0, item.position))
      : null
  return {
    id: item.id,
    state: stateOf(map, item.id),
    secondsLeft: left,
    downloadable: !isPreviewId(item.id) && Boolean(item.showId),
  }
}

/**
 * The "ready for the ride" line for the playing episode and Up Next, the ids "Fill for my ride"
 * would download, and the button's action. Nothing is offered with no connection.
 */
export function useReady() {
  const queue = useUpNext()
  const map = useDownloadMap()
  const minutes = useRideMinutes()
  const offline = useOffline()
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  // Whole minutes left, so the line does not draw again at every tick of the clock; -1: unknown.
  const left = usePlayerValue((view) =>
    view.duration !== null && view.duration > 0
      ? Math.round(Math.max(0, view.duration - view.position) / 60) * 60
      : -1,
  )
  const playing = useMemo<ReadyEntry | null>(
    () =>
      episode
        ? {
            id: episode.id,
            state: stateOf(map, episode.id),
            secondsLeft: left < 0 ? null : left,
            downloadable: !isPreviewId(episode.id),
          }
        : null,
    [episode, map, left],
  )
  const entries = useMemo(
    () => queue.map((item) => itemEntry(item, map)),
    [queue, map],
  )
  const line = readyLine(playing, entries)
  const plan = useMemo(
    () => (offline ? [] : ridePlan(playing, entries, minutes * 60)),
    [offline, playing, entries, minutes],
  )

  function fill() {
    for (const id of plan) {
      const item = queue.find((queued) => queued.id === id)
      if (item?.showId) {
        pressDownload("download", {
          id,
          showId: item.showId,
          title: item.title,
          audioUrl: item.url,
          audioType: item.type,
        })
      } else if (episode?.id === id) {
        pressDownload("download", episode)
      }
    }
    done()
  }

  return { line, plan, fill }
}
