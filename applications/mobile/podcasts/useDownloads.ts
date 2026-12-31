// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Alert } from "react-native"

import { getShow } from "@/modules/podcasts/db"
import {
  type DownloadAction,
  type DownloadMap,
  applyChange,
  downloadedCount,
  finishedIdsReader,
  mapFromList,
  notFailedIdsReader,
  storageOf,
} from "@/modules/podcasts/downloads"
import {
  cancelDownload,
  deleteDownload,
  listDownloads,
  startDownload,
  storageUsed,
} from "@/modules/podcasts/downloadsNative"
import { createFirstRead } from "@/modules/podcasts/firstRead"
import { type DownloadInfo, Podcasts } from "@/modules/podcasts/index"
import { type StoredEpisode } from "@/modules/podcasts/library"
import { isLocalEpisodeId } from "@/modules/podcasts/localFiles"
import { readableError } from "@/modules/podcasts/nativeError"
import { finishedDownloadsReader } from "@/modules/podcasts/onPhone"

// What the screens know about downloads: read once from Swift, then kept fresh by its
// onDownloadChange event. One copy is shared by every screen.
let current: DownloadMap = {}
// Tells "not read yet" from "no downloads"; a failed first read lets the next use try again.
const firstRead = createFirstRead()
let listening = false
const listeners = new Set<() => void>()

function publish(next: DownloadMap) {
  current = next
  for (const listener of [...listeners]) listener()
}

/** Starts the first read of the downloads. It runs once, with the first screen that listens. */
function startDownloads() {
  if (Podcasts === null || !firstRead.begin()) return
  // Listening comes first, so a change during the first read is not lost. It is added once,
  // even when a failed first read lets this run again.
  if (!listening) {
    listening = true
    Podcasts.addListener("onDownloadChange", (change) =>
      publish(applyChange(current, change)),
    )
  }
  listDownloads().then(
    (list) => {
      firstRead.succeed()
      publish({ ...mapFromList(list), ...current })
    },
    (cause: unknown) => {
      firstRead.fail()
      console.warn("Couldn't read the downloads", cause)
      // The screens stop waiting and draw what is known.
      publish(current)
    },
  )
}

function subscribe(listener: () => void): () => void {
  startDownloads()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Whether the downloads were read from Swift yet. A screen draws nothing for them until then,
 * not "No downloads yet". Where there is no native module there is nothing to wait for.
 */
export function useDownloadsLoaded(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => Podcasts === null || firstRead.loaded(),
  )
}

/** Every download, by episode id. */
export function useDownloadMap(): DownloadMap {
  return useSyncExternalStore(subscribe, () => current)
}

/**
 * The states of these episodes' downloads, in the same order; undefined for one with none.
 * Draws again only when one of these states changes, not at a progress step.
 */
export function useDownloadStates(
  ids: readonly string[],
): readonly (DownloadInfo["state"] | undefined)[] {
  // As text, so that the same states compare equal.
  const states = useSyncExternalStore(subscribe, () =>
    ids.map((id) => current[id]?.state ?? "").join(","),
  )
  return useMemo(
    () =>
      states
        .split(",")
        .map((state) => (state || undefined) as DownloadInfo["state"]),
    [states],
  )
}

// The ids of the finished downloads as a set. It keeps its identity through every progress step.
const finishedIds = finishedIdsReader()

/**
 * The episodes whose download has finished. Draws again only when a download finishes or
 * goes, not at every progress step of every download (`useDownloadMap` does that).
 */
export function useDownloadedIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => finishedIds(current))
}

/**
 * How many downloads Library's "Downloaded" row counts. A number, so it draws again only when
 * the count changes, not at every progress step.
 */
export function useDownloadCount(): number {
  return useSyncExternalStore(subscribe, () => downloadedCount(current))
}

const finishedList = finishedDownloadsReader()

/** The finished downloads. Draws again only when one finishes or goes, not at every progress step. */
export function useFinishedDownloads(): readonly DownloadInfo[] {
  return useSyncExternalStore(subscribe, () => finishedList(current))
}

const notFailedIds = notFailedIdsReader()

/**
 * The episodes whose download is on the phone or on its way (not failed). Keeps its identity
 * through progress steps, so the selection bar does not draw again at each one.
 */
export function useNotFailedIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => notFailedIds(current))
}

/** One episode's download, or undefined when it has none. Draws again only when it changes. */
export function useDownload(episodeId: string): DownloadInfo | undefined {
  return useSyncExternalStore(subscribe, () => current[episodeId])
}

/** Only the state of one episode's download: draws again when it changes, not at a progress step. */
export function useDownloadState(
  episodeId: string,
): DownloadInfo["state"] | undefined {
  return useSyncExternalStore(subscribe, () => current[episodeId]?.state)
}

/** Whether the app itself began this episode's download, which then waits for Wi-Fi. */
export function isAutomatic(episodeId: string): boolean {
  return current[episodeId]?.automatic === true
}

/**
 * Bytes taken by finished downloads, asked of Swift again whenever the set of finished
 * downloads changes. Null until the first answer, so a screen does not show a zero.
 */
export function useStorageUsed(): number | null {
  const map = useDownloadMap()
  const loaded = useDownloadsLoaded()
  const [bytes, setBytes] = useState<number | null>(null)
  const finished = Object.values(map)
    .filter((info) => info.state === "downloaded")
    .map((info) => info.episodeId)
    .sort()
    .join(",")
  useEffect(() => {
    let live = true
    storageUsed().then(
      (value) => {
        if (live) setBytes(value)
      },
      // Swift can't be asked: what the screens know is close enough, once they know it.
      () => {
        if (live && loaded) setBytes(storageOf(map))
      },
    )
    return () => {
      live = false
    }
    // Only a change in which downloads are finished (or their first read) can change the number.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, loaded])
  return bytes
}

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

/**
 * What a tap on a download button does. Deleting asks first. `automatic` is for a download that
 * comes back and that the app itself had begun: it waits for Wi-Fi again.
 */
export function pressDownload(
  action: DownloadAction,
  episode: Pick<
    StoredEpisode,
    "id" | "showId" | "title" | "audioUrl" | "audioType"
  > & { imageUrl?: string | null; chaptersUrl?: string | null },
  automatic = false,
) {
  switch (action) {
    case "download":
    case "retry":
      // The show's language picks the transcript's language; without one, the phone's.
      getShow(episode.showId)
        .then(
          (show) =>
            startDownload(
              episode.id,
              episode.audioUrl,
              episode.audioType,
              automatic,
              show?.language ?? null,
              episode.showId,
              // The picture the player shows for it, so the saved cover is the same one.
              episode.imageUrl ?? show?.imageUrl ?? null,
              episode.chaptersUrl,
            ),
          () =>
            startDownload(
              episode.id,
              episode.audioUrl,
              episode.audioType,
              automatic,
              null,
              episode.showId,
              episode.imageUrl ?? null,
              episode.chaptersUrl,
            ),
        )
        .catch((cause: unknown) =>
          tell("The Episode Couldn’t Be Downloaded", cause),
        )
      return
    case "cancel":
      cancelDownload(episode.id).catch((cause: unknown) =>
        tell("The Download Couldn’t Be Canceled", cause),
      )
      return
    case "delete":
      confirmDelete(episode)
  }
}

export function confirmDelete(episode: Pick<StoredEpisode, "id" | "title">) {
  // An added file's download is its only copy; "Delete File" in its menu is the way.
  if (isLocalEpisodeId(episode.id)) return
  Alert.alert(
    "Delete This Download?",
    `${episode.title} is removed from your phone. You can download it again later.`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteDownload(episode.id).catch((cause: unknown) =>
            tell("The Download Couldn’t Be Deleted", cause),
          )
        },
      },
    ],
  )
}
