// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { useSyncExternalStore } from "react"
import { AppState } from "react-native"

import { type SkipNote } from "@/modules/podcasts/ads"
import {
  backAfterSkip,
  undoAdSkip,
  undoEndAdSkip,
} from "@/modules/podcasts/adsNative"
import { Podcasts } from "@/modules/podcasts/index"
import { nativeIdFor } from "@/modules/podcasts/playback"
import { usePlayerValue } from "@/modules/podcasts/playerInstance"
import { createSkipNotes } from "@/modules/podcasts/skipNotes"

import { adsEdited } from "./useAds"

// The "Skipped ad" note: set by Swift's onAdSkipped, gone after six seconds or when the skip
// is undone, and the one about the ad the episode before ended with (onEndAdSkipped). One copy is
// shared by every screen that shows it; skipNotes.ts says which one shows.
const listeners = new Set<() => void>()
const notes = createSkipNotes(() => {
  for (const listener of [...listeners]) listener()
})
let started = false

function start() {
  if (started || Podcasts === null) return
  started = true
  Podcasts.addListener("onAdSkipped", notes.skipped)
  Podcasts.addListener("onEndAdSkipped", notes.episodeEnded)
  Podcasts.addListener("onAdUndone", notes.undone)
  AppState.addEventListener("change", (state) => {
    if (state === "active") notes.opened()
  })
}

function subscribe(listener: () => void): () => void {
  start()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The note to show now, or null. It goes by itself after some seconds, and it is not shown over
 * another episode than the one it was made for.
 */
export function useSkipNote(): SkipNote | null {
  const note = useSyncExternalStore(subscribe, notes.get)
  // Swift names the note by its own id, which a followed preview keeps.
  const loadedId = usePlayerValue((view) =>
    view.episode ? nativeIdFor(view, view.episode.id) : null,
  )
  return note !== null && note.episodeId === loadedId ? note : null
}

/**
 * Undo: back to the ad's start, playing. The note goes when Swift says it was undone. For the ad
 * the episode before ended with that is in that episode.
 */
export function pressUndo() {
  const undo = notes.get()?.ended ? undoEndAdSkip : undoAdSkip
  undo().then(
    (done) => {
      if (!done) notes.close()
    },
    (cause: unknown) => console.warn("Couldn't undo the skip", cause),
  )
}

/** Back 10 s: the skip went too far. Swift saves the trim, the note goes, ad lists read again. */
export function pressBack() {
  backAfterSkip().then(
    () => {
      notes.close()
      adsEdited()
    },
    (cause: unknown) => console.warn("Couldn't go back after the skip", cause),
  )
}
