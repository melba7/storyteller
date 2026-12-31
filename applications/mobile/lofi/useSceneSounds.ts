// LOFI-FORK: which books have scene sounds, and asking the Mac for more (see FORK.md).
//
// One shared copy of the Mac's status and the phone's requests, read from the linked sounds
// folder when a screen that shows them opens and every minute while one is open. When the
// Mac has finished a book the phone has not got, the folder is looked at by itself, so new
// sounds arrive without "Check for new files". The rules are in sceneSounds.ts.
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react"

import { useIsNotBackground } from "@/hooks/useIsNotBackground"
import { logger } from "@/logger"
import {
  type LinkedFileRead,
  LofiScore,
  type LofiLinkedFolder,
} from "@/modules/lofi-score"

import {
  type BookRequest,
  type MacStatus,
  REQUESTS_FILE,
  STATUS_FILE,
  changeRequests,
  needsLook,
  openRequests,
  parseMacStatus,
  parseRequests,
  requestsText,
} from "./sceneSounds"

type Shared = {
  status: MacStatus | null
  requests: BookRequest[]
  /** The folder could not be written: the reason, for the screen. */
  problem: string | null
}

let shared: Shared = { status: null, requests: [], problem: null }
const listeners = new Set<() => void>()
let reading: Promise<void> | null = null
let looking = false

function publish(next: Partial<Shared>) {
  shared = { ...shared, ...next }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function writeRequests(requests: BookRequest[]): Promise<string | null> {
  if (!LofiScore) return "Not in this version of the app."
  const result = await LofiScore.writeLinkedFolderFile(
    REQUESTS_FILE,
    requestsText(requests),
  )
  switch (result.status) {
    case "written":
      return null
    case "notLinked":
      return "Pick your sounds folder in Settings first."
    case "folderGone":
      return "The sounds folder was moved or deleted. Pick it again in Settings."
    case "unwritable":
      return `The sounds folder could not be written: ${result.message}`
  }
}

/** The file is there but can't be read now (iCloud has not brought it): its requests are unknown. */
function isAway(own: LinkedFileRead): boolean {
  return own.status === "notDownloaded" || own.status === "unreadable"
}

/** Reads both files once (calls at the same time share one read). */
async function readBoth(folder: LofiLinkedFolder | null | undefined) {
  if (!LofiScore) return
  const module = LofiScore
  reading ??= (async () => {
    try {
      const [status, own] = await Promise.all([
        module.readLinkedFolderFileStatus(STATUS_FILE),
        module.readLinkedFolderFileStatus(REQUESTS_FILE),
      ])
      const mac = status.status === "found" ? parseMacStatus(status.text) : null
      if (isAway(own)) return publish({ status: mac ?? shared.status })
      const requests = parseRequests(own)
      // A book the Mac has finished needs no request any more.
      const open = openRequests(requests, mac)
      if (open.length !== requests.length) await writeRequests(open)
      publish({ status: mac ?? shared.status, requests: open })
      // The folder can be read (again), so what stopped the last ask is over.
      if (own.status === "found" || own.status === "missing")
        publish({ problem: null })
    } catch (error) {
      logger.error(`Lofi book sounds: ${String(error)}`)
    } finally {
      reading = null
    }
  })()
  await reading
  if (needsLook(shared.status, folder) && !looking) {
    looking = true
    try {
      await module.syncSoundsFolder()
    } catch (error) {
      logger.error(`Lofi book sounds, fetching new sounds: ${String(error)}`)
    } finally {
      looking = false
    }
  }
}

/**
 * The Mac's status and the phone's requests, kept fresh while the calling screen is open.
 * `folder` is the linked folder from the atmosphere's status (null when none is linked).
 */
export function useSceneSounds(folder: LofiLinkedFolder | null | undefined) {
  const state = useSyncExternalStore(subscribe, () => shared)
  // Nobody sees the page of a locked phone.
  const isRead = useIsNotBackground() && !!folder
  // The folder's fields change on every poll of the status; the timer reads the newest.
  const folderRef = useRef(folder)
  folderRef.current = folder

  useEffect(() => {
    if (!isRead) return
    void readBoth(folderRef.current)
    const timer = setInterval(() => void readBoth(folderRef.current), 60_000)
    return () => clearInterval(timer)
  }, [isRead])

  /** Asks the Mac for a book's scene sounds, or takes the ask back. */
  const ask = useCallback(
    async (book: { uuid: string; title: string }, want: boolean) => {
      // Never write over requests that have not been read yet.
      if (reading) await reading
      const own = await LofiScore?.readLinkedFolderFileStatus(REQUESTS_FILE)
      const before = own ? parseRequests(own) : []
      const next = changeRequests(before, book, want, Date.now())
      const problem =
        own && isAway(own)
          ? "iCloud has not brought your earlier requests to this phone yet. Try again in a minute."
          : await writeRequests(next)
      publish(problem ? { problem } : { requests: next, problem: null })
      return problem
    },
    [],
  )

  return { ...state, ask }
}
