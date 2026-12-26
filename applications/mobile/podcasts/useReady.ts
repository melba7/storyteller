// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useMemo, useRef, useSyncExternalStore } from "react"
import { Alert } from "react-native"

import { getShow } from "@/modules/podcasts/db"
import { getWifiOnly, startDownload } from "@/modules/podcasts/downloadsNative"
import {
  type DownloadInfo,
  Podcasts,
  type UpNextItem,
} from "@/modules/podcasts/index"
import { ownTime } from "@/modules/podcasts/listenSpeed"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { player, usePlayerValue } from "@/modules/podcasts/playerInstance"
import { isPreviewId } from "@/modules/podcasts/preview"
import {
  type ReadyEntry,
  readyLine,
  readySeconds,
  ridePlan,
} from "@/modules/podcasts/ready"
import { type RideTarget, startAll } from "@/modules/podcasts/rideFill"

import { done } from "./haptics"
import { useOffline } from "./useConnection"
import { useDownloadStates, useDownloadsLoaded } from "./useDownloads"
import { useQueueSpeed } from "./useListenSpeed"
import { useRideMinutes } from "./useRide"
import { useUpNext } from "./useUpNext"

function stateOf(
  state: DownloadInfo["state"] | undefined,
): ReadyEntry["state"] {
  if (state === "downloaded") return "finished"
  return state === "queued" || state === "downloading" ? "downloading" : "none"
}

function itemEntry(
  item: UpNextItem,
  download: DownloadInfo["state"] | undefined,
  speed: number,
): ReadyEntry {
  const left =
    item.duration && item.duration > 0
      ? ownTime(Math.max(0, item.duration - Math.max(0, item.position)), speed)
      : null
  return {
    id: item.id,
    state: stateOf(download),
    secondsLeft: left,
    downloadable:
      !isPreviewId(item.id) &&
      !isLocalEpisodeId(item.id) &&
      Boolean(item.showId),
  }
}

/** True when the Wi-Fi-only setting is on and the phone is not on Wi-Fi. A failed read says no. */
async function waitingForWiFi(): Promise<boolean> {
  try {
    return (await getWifiOnly()) && !(await Podcasts?.isOnWiFi())
  } catch {
    return false
  }
}

/**
 * The "ready for the ride" line for the playing episode and Up Next, whether it says a time, the ids
 * "Fill for my ride" would download, and the button's action. Nothing is offered with no connection.
 */
export function useReady() {
  const queue = useUpNext()
  const speedOf = useQueueSpeed()
  // Until the downloads are read, nothing is known to be saved, so the line waits.
  const downloadsLoaded = useDownloadsLoaded()
  const minutes = useRideMinutes()
  const offline = useOffline()
  const episode = useSyncExternalStore(
    player.subscribe,
    () => player.getView().episode,
  )
  // Whole minutes left at the speed (a ride is in real minutes), so the line does not draw
  // again at every tick of the clock; -1: unknown.
  const left = usePlayerValue((view) =>
    view.duration !== null && view.duration > 0
      ? Math.round(
          ownTime(Math.max(0, view.duration - view.position), view.rate) / 60,
        ) * 60
      : -1,
  )
  const loaded = usePlayerValue((view) => view.loaded)
  // The playing episode's download first, then the queue's. Only their states: a progress
  // step must not draw the line again.
  const ids = useMemo(
    () => [episode?.id ?? "", ...queue.map((item) => item.id)],
    [episode, queue],
  )
  const [playingState, ...queueStates] = useDownloadStates(ids)
  // A new array at every draw otherwise: the states themselves say when they changed.
  const queueKey = queueStates.join(",")
  // An episode remembered after a restart that was already played is not what plays next.
  const playing = useMemo<ReadyEntry | null>(
    () =>
      episode && (loaded || !episode.played)
        ? {
            id: episode.id,
            state: stateOf(playingState),
            secondsLeft: left < 0 ? null : left,
            downloadable:
              !isPreviewId(episode.id) && !isLocalEpisodeId(episode.id),
          }
        : null,
    [episode, loaded, playingState, left],
  )
  const entries = useMemo(
    () =>
      queue.map((item, at) => itemEntry(item, queueStates[at], speedOf(item))),
    // `queueKey` stands for `queueStates`.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [queue, queueKey, speedOf],
  )
  const line = downloadsLoaded
    ? readyLine(playing, entries, { offline, rideSeconds: minutes * 60 })
    : ""
  const plan = useMemo(
    () =>
      offline || !downloadsLoaded
        ? []
        : ridePlan(playing, entries, minutes * 60),
    [offline, downloadsLoaded, playing, entries, minutes],
  )

  // A second tap while the first is still starting its downloads does nothing.
  const filling = useRef(false)

  /** Starts the planned downloads quietly; one short alert only if none could start. */
  async function fill() {
    if (filling.current) return
    filling.current = true
    try {
      await fillPlan()
    } finally {
      filling.current = false
    }
  }

  async function fillPlan() {
    // With "Download only on Wi-Fi" on and no Wi-Fi the downloads only wait, so say so.
    const waiting = await waitingForWiFi()
    const targets: RideTarget[] = []
    for (const id of plan) {
      const item = queue.find((queued) => queued.id === id)
      const source = item?.showId
        ? {
            url: item.url,
            type: item.type,
            showId: item.showId,
            artworkUrl: item.artworkUrl ?? null,
          }
        : episode?.id === id
          ? {
              url: episode.audioUrl,
              type: episode.audioType,
              showId: episode.showId,
              artworkUrl: episode.imageUrl ?? null,
            }
          : null
      if (!source) continue
      const show = await getShow(source.showId).catch(() => null)
      targets.push({
        id,
        url: source.url,
        type: source.type,
        language: show?.language ?? null,
        showId: source.showId,
        artworkUrl: source.artworkUrl ?? show?.imageUrl ?? null,
      })
    }
    const result = await startAll(targets, startDownload)
    if (result.started === 0 && result.failed > 0) {
      Alert.alert(
        "The Episodes Couldn’t Be Downloaded",
        readableError(result.firstError),
      )
    } else if (waiting) {
      Alert.alert(
        "Waiting for Wi-Fi",
        "“Download Only on Wi-Fi” is on, so these episodes download when you’re on Wi-Fi. You can turn it off in Settings.",
      )
    } else {
      done()
    }
  }

  // Until the downloads are read it is taken to say one, as it nearly always does.
  const timed = !downloadsLoaded || readySeconds(playing, entries) > 0
  return { line, timed, plan, fill }
}
