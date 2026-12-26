// LOFI-FORK: the books that the tab bar's one mini player may show (see FORK.md).
//
// The mini player draws a book from what the store has read of it, and so do its buttons and the
// player. The tab bar therefore asks here first: a book that is still being read, or that is not
// there any more, gets no capsule, because there would be nothing in it.
import { formatOnPhone } from "@/lofi/formatOnPhone"
import { localApi } from "@/store/localApi"
import { store } from "@/store/store"
import { type UUID } from "@/uuid"

import { type MiniBook } from "./miniRules"

/** Still being read, there to be drawn, or not there (any more). */
export type BookLook = "waits" | "there" | "gone"

interface Kept {
  /** What the store has read of the book. */
  read: () => { data?: unknown; isError: boolean }
  /** Ends the reading. Null while the book is not kept, because it was not there. */
  stop: (() => void) | null
}

const books = new Map<string, Kept>()

function ask(uuid: string) {
  return localApi.endpoints.getBook.initiate({ uuid: uuid as UUID })
}

/** Reads a book once, for the first picture after a start. */
export async function readBook(uuid: string) {
  const asked = store.dispatch(ask(uuid))
  try {
    return await asked.unwrap()
  } finally {
    asked.unsubscribe()
  }
}

export function bookLook(uuid: string): BookLook {
  const kept = books.get(uuid)
  if (!kept) return "waits"
  const { data, isError } = kept.read()
  if (data) return "there"
  return data === null || isError || !kept.stop ? "gone" : "waits"
}

/** The book as its files on the phone allow it now, or null once they were removed. */
export function onPhone({ uuid, format }: MiniBook): MiniBook | null {
  const select = localApi.endpoints.getBook.select({ uuid: uuid as UUID })
  const here = formatOnPhone(select(store.getState()).data ?? null, format)
  return here && { uuid, format: here }
}

/**
 * The store goes on reading these books, and no others: a change or a removal is known at once. A
 * book that is not there is let go, or the store would still say so after it was downloaded again.
 * It runs at every tick of a clock, and what it dispatches makes it run again inside itself.
 */
export function keepReading(uuids: readonly string[]): void {
  for (const [uuid, { stop }] of [...books]) {
    if (uuids.includes(uuid)) continue
    books.delete(uuid)
    stop?.()
  }
  for (const uuid of uuids) {
    const kept = books.get(uuid)
    const look = kept ? bookLook(uuid) : "waits"
    if (kept?.stop && look === "gone") {
      const { stop } = kept
      kept.stop = null
      stop()
    } else if (!kept || (!kept.stop && look === "there")) {
      const select = localApi.endpoints.getBook.select({ uuid: uuid as UUID })
      const next: Kept = {
        read: () => select(store.getState()),
        stop: () => {},
      }
      books.set(uuid, next)
      next.stop = store.dispatch(ask(uuid)).unsubscribe
    }
  }
}
