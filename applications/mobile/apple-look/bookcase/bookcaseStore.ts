// LOFI-FORK: the bookcase's shelves and order, kept on the phone (see docs/PLAN.md BS1, FORK.md).
//
// Kept in AsyncStorage like the podcasts' ride length (no database change). One copy is shared by
// every page. A change waits for what was kept, so that it never takes the place of all of it; after
// a failure to read it is tried again with the next change. A failure to save keeps the change for
// as long as the app runs.
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useSyncExternalStore } from "react"

import { EMPTY_BOOKCASE, type SavedBookcase, readBookcase } from "./bookcase"

const KEY = "books.bookcase"

type Change = (saved: SavedBookcase) => SavedBookcase

let current = EMPTY_BOOKCASE
let reading: "not yet" | "now" | "done" = "not yet"
/** What was changed before the bookcase was read. */
let waiting: Change[] = []
const listeners = new Set<() => void>()

function publish(next: SavedBookcase) {
  if (next === current) return
  current = next
  for (const listener of [...listeners]) listener()
}

function keep() {
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch((cause: unknown) => {
    console.warn("Couldn't keep the bookcase", cause)
  })
}

function read() {
  if (reading !== "not yet") return
  reading = "now"
  AsyncStorage.getItem(KEY).then(
    (raw) => {
      reading = "done"
      const kept = readBookcase(raw)
      const next = waiting.reduce((saved, change) => change(saved), kept)
      waiting = []
      publish(next)
      if (next !== kept) keep()
    },
    (cause: unknown) => {
      reading = "not yet"
      console.warn("Couldn't read the bookcase", cause)
    },
  )
}

function subscribe(listener: () => void) {
  read()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const get = () => current

/** Shows the change at once and keeps it. */
export function changeBookcase(change: Change) {
  const next = change(current)
  if (reading === "done") {
    if (next === current) return
    publish(next)
    keep()
    return
  }
  waiting.push(change)
  publish(next)
  read()
}

export function useSavedBookcase(): SavedBookcase {
  return useSyncExternalStore(subscribe, get, get)
}
