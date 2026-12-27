// LOFI-FORK: the short line that says what was just done (see apple-look/Toast.tsx, FORK.md).
import { type Symbol } from "./Buttons"

export type ToastNote = {
  /** What was done, in a few words: "Added to Up Next". */
  text: string
  symbol?: Symbol
  /** Takes it back. Only where it comes back exactly as it was. */
  undo?: () => void
  /** Something came to Up Next: a tap on the words shows it there. */
  upNext?: boolean
}

export type ShownToast = ToastNote & { key: number }

/** How long a line stays, in milliseconds. One that can be tapped gives a finger the time for it. */
export const TOAST_MS = 2500
export const UNDO_MS = 4000
/** With VoiceOver the line is read out first, and has to be found after that. */
export const UNDO_SPOKEN_MS = 15000

/** Keeps the one line there is. A new one takes the place of the one before. */
export function createToasts(
  later: (run: () => void, ms: number) => () => void = (run, ms) => {
    const timer = setTimeout(run, ms)
    return () => clearTimeout(timer)
  },
  now: () => number = Date.now,
) {
  let shown: ShownToast | null = null
  let count = 0
  let since = 0
  let cancel = () => {}
  const listeners = new Set<() => void>()
  // The places it can be drawn, the last one on top: a page over the tabs brings its own.
  let hosts: readonly number[] = []

  function publish(next: ShownToast | null) {
    shown = next
    for (const listener of [...listeners]) listener()
  }

  function hide() {
    cancel()
    cancel = () => {}
    if (shown) publish(null)
  }

  return {
    get: () => shown,
    top: () => hosts[hosts.length - 1] ?? null,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    show(note: ToastNote) {
      cancel()
      count += 1
      since = now()
      publish({ ...note, key: count })
      cancel = later(hide, note.undo || note.upNext ? UNDO_MS : TOAST_MS)
    },
    /**
     * Gives the line with this key more time, if it is still there. The time counts from when it
     * came: a page that takes it over gives it no new one. The file of an episode that its Undo
     * brings back waits only so long (PodcastDownloadAhead.swift).
     */
    stay(key: number, ms: number) {
      if (shown?.key !== key) return
      cancel()
      cancel = later(hide, since + ms - now())
    },
    hide,
    /** Takes a line back and puts it away. */
    undo() {
      const undo = shown?.undo
      hide()
      undo?.()
    },
    addHost(id: number) {
      hosts = [...hosts, id]
      publish(shown)
      return () => {
        hosts = hosts.filter((one) => one !== id)
        publish(shown)
      }
    },
  }
}

export const toasts = createToasts()

/** Says in one short line at the bottom what was just done. */
export function showToast(note: ToastNote) {
  toasts.show(note)
}
