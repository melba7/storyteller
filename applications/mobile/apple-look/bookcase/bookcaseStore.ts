// LOFI-FORK: the bookcase's shelves and order, kept on the phone (see docs/PLAN.md BS1, FORK.md).
//
// Kept in AsyncStorage like the podcasts' ride length (no database change). One copy is shared by
// every page. A failure to read gives the empty bookcase; a failure to save keeps the change for as
// long as the app runs.
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useSyncExternalStore } from "react"

import { EMPTY_BOOKCASE, type SavedBookcase, readBookcase } from "./bookcase"

const KEY = "books.bookcase"

let current = EMPTY_BOOKCASE
let started = false
/** Something was changed before the first read answered, so that read is not used. */
let changed = false
const listeners = new Set<() => void>()

function publish(next: SavedBookcase) {
  current = next
  for (const listener of [...listeners]) listener()
}

function start() {
  if (started) return
  started = true
  AsyncStorage.getItem(KEY).then(
    (raw) => {
      if (!changed) publish(readBookcase(raw))
    },
    () => {
      started = false
    },
  )
}

function subscribe(listener: () => void) {
  start()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const get = () => current

/** Shows the change at once and keeps it. */
export function changeBookcase(
  change: (saved: SavedBookcase) => SavedBookcase,
) {
  changed = true
  const next = change(current)
  if (next === current) return
  publish(next)
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((cause: unknown) => {
    console.warn("Couldn't keep the bookcase", cause)
  })
}

export function useSavedBookcase(): SavedBookcase {
  return useSyncExternalStore(subscribe, get, get)
}
