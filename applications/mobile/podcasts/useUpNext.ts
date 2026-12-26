// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useSyncExternalStore } from "react"
import { Alert } from "react-native"

import { getEpisode, getShow } from "@/modules/podcasts/db"
import { createFirstRead } from "@/modules/podcasts/firstRead"
import { Podcasts, type UpNextItem } from "@/modules/podcasts/index"
import { type Show, type StoredEpisode } from "@/modules/podcasts/library"
import { readableError } from "@/modules/podcasts/nativeError"
import { isPreviewId } from "@/modules/podcasts/preview"
import {
  orderAfterMove,
  placeBack,
  queueItem,
  queuedLabel,
  withSavedPlace,
} from "@/modules/podcasts/upNext"
import {
  clearUpNext,
  listUpNext,
  moveInUpNext,
  putBackInUpNext,
  queueEpisode,
  removeFromUpNext,
  requeue,
} from "@/modules/podcasts/upNextNative"

// What the screens know about Up Next: read once from Swift, then kept fresh by its
// onUpNextChange event. One copy is shared by every screen.
let current: readonly UpNextItem[] = []
// Tells "not read yet" from "nothing queued"; a failed first read lets the next use try again.
const firstRead = createFirstRead()
let listening = false
// Counts the changes Swift sent, so a read that began before one does not overwrite it.
let changes = 0
// While an episode goes back to its old place, in two steps, the first of them is not drawn.
let puttingBack = false
const listeners = new Set<() => void>()

function publish(next: readonly UpNextItem[]) {
  current = next
  for (const listener of [...listeners]) listener()
}

/** Reads the queue from Swift again (after something went wrong, to show the truth). */
function reread() {
  listUpNext().then(publish, (cause: unknown) => {
    console.warn("Couldn't read Up Next", cause)
  })
}

/** Starts the first read of the queue. It runs once, with the first screen that listens. */
function startUpNext() {
  if (Podcasts === null || !firstRead.begin()) return
  // Listening comes first, so a change during the first read is not lost. It is added once,
  // even when a failed first read lets this run again.
  if (!listening) {
    listening = true
    Podcasts.addListener("onUpNextChange", (change) => {
      changes += 1
      // The event carries the whole queue, so it is as good as a first read.
      firstRead.succeed()
      if (!puttingBack) publish(change.items)
    })
  }
  const seen = changes
  listUpNext().then(
    (items) => {
      firstRead.succeed()
      if (changes === seen) publish(items)
    },
    (cause: unknown) => {
      firstRead.fail()
      console.warn("Couldn't read Up Next", cause)
      // The screens stop waiting and draw what is known.
      publish(current)
    },
  )
}

function subscribe(listener: () => void): () => void {
  startUpNext()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Whether the queue was read from Swift yet. A screen draws nothing for it until then, not
 * "Nothing in Up Next". Where there is no native module there is nothing to wait for.
 */
export function useUpNextLoaded(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => Podcasts === null || firstRead.loaded(),
  )
}

/** The queue, in play order. */
export function useUpNext(): readonly UpNextItem[] {
  return useSyncExternalStore(subscribe, () => current)
}

/**
 * One episode's place in the queue as a row says it ("Up Next, number 2"), or "" when it is
 * not queued. Draws again only when that text changes, not at every change of the queue.
 */
export function useQueued(episodeId: string): string {
  return useSyncExternalStore(subscribe, () => queuedLabel(current, episodeId))
}

function tell(title: string, cause: unknown) {
  Alert.alert(title, readableError(cause))
}

/** Queues the row with the place the library has saved; a failed read queues the row as it is. */
async function queueWithSavedPlace(
  episode: StoredEpisode,
  show: Show | null,
  place: "next" | "last",
) {
  let row = episode
  if (!isPreviewId(episode.id)) {
    try {
      row = withSavedPlace(episode, await getEpisode(episode.id))
    } catch {
      row = episode
    }
  }
  await queueEpisode(row, show, place)
}

/** Puts an episode at the top or bottom of Up Next. */
export function addToUpNext(
  episode: StoredEpisode,
  show: Show | null,
  place: "next" | "last",
) {
  queueWithSavedPlace(episode, show, place).catch((cause: unknown) =>
    tell("The Episode Couldn’t Be Added", cause),
  )
}

/** Moves a queued episode to the top or bottom. */
export function moveToEnd(item: UpNextItem, place: "next" | "last") {
  requeue(item, place).catch((cause: unknown) =>
    tell("The Episode Couldn’t Be Moved", cause),
  )
}

/** With the notes and the show's page, which the ad rules read and Swift's list leaves out. */
async function withNotes(item: UpNextItem): Promise<UpNextItem> {
  const episode = await getEpisode(item.id).catch(() => null)
  if (!episode) return item
  const show = await getShow(episode.showId).catch(() => null)
  return { ...queueItem(episode, show), ...item }
}

/** Takes an episode out. What it gives back puts it in again, at its old place. */
export function removeQueued(id: string): () => void {
  const place = current.findIndex((item) => item.id === id)
  const item = current[place]
  const next = current[place + 1]?.id
  removeFromUpNext(id).catch((cause: unknown) =>
    tell("The Episode Couldn’t Be Removed", cause),
  )
  return () => {
    if (!item) return
    puttingBack = true
    withNotes(item)
      .then((whole) => putBackInUpNext(whole, placeBack(current, place, next)))
      .catch((cause: unknown) => tell("The Episode Couldn’t Be Added", cause))
      .finally(() => {
        puttingBack = false
        reread()
      })
  }
}

/** Moves one episode and shows the new order at once; Swift confirms it with its event. */
export function moveQueued(from: number, to: number) {
  publish(orderAfterMove(current, from, to))
  moveInUpNext(from, to).catch((cause: unknown) => {
    reread()
    tell("The Episode Couldn’t Be Moved", cause)
  })
}

/** Asks first, then empties Up Next. */
export function confirmClear(count: number) {
  Alert.alert(
    "Clear Up Next?",
    `This takes ${count === 1 ? "the episode" : `all ${count} episodes`} out of Up Next. Downloads and your places are kept.`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: () => {
          clearUpNext().catch((cause: unknown) =>
            tell("Up Next Couldn’t Be Cleared", cause),
          )
        },
      },
    ],
  )
}
