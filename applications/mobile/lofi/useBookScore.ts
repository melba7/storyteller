// LOFI-FORK: brings a book's score (its atmosphere cues) from the Storyteller
// server when the phone has none for the open book (see FORK.md). The fork's server keeps each score inside the read-aloud EPUB and
// serves it at GET /api/v2/books/<id>/lofi-score; a server without the route
// answers 404 and is asked again an hour later.
import { skipToken } from "@reduxjs/toolkit/query"
import { useEffect, useState } from "react"

import { logger } from "@/logger"
import { LofiScore, type LofiStatus } from "@/modules/lofi-score"
import { bookNeedingScore } from "@/modules/lofi-score/status"
import {
  useGetBookQuery,
  useGetServerAccessTokenQuery,
  useGetServerQuery,
} from "@/store/localApi"
import { type UUID } from "@/uuid"

/** When each book was last asked for, so a book without a score is asked once an hour. */
const askedAt = new Map<string, number>()
const ASK_AGAIN_AFTER = 60 * 60 * 1000
/** A failed ask (offline, the server down) is tried again this soon. */
const RETRY_AFTER = 60 * 1000

/** For tests: forget when books were asked for. */
export function resetScoreRequests() {
  askedAt.clear()
}

/**
 * Fetches the score of the book the sounds are following and hands it to the
 * native module, which keeps it with the book and reads the book again.
 * A score the native module rejects is "none"; a failed request throws.
 */
export async function fetchBookScore(
  bookUuid: string,
  baseUrl: string,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<"installed" | "none" | "failed"> {
  if (!LofiScore) return "failed"
  const url = `${baseUrl.replace(/\/$/, "")}/api/v2/books/${bookUuid}/lofi-score`
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (response.status === 404) return "none"
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const score = await response.text()
  try {
    await LofiScore.installBookScore(bookUuid, score)
  } catch (error) {
    // The app cannot use this score (another format, no cues). The server will
    // answer the same again, so it is asked in an hour, like a book with no score.
    logger.error(
      `Lofi score for book ${bookUuid} was rejected: ${String(error)}`,
    )
    return "none"
  }
  return "installed"
}

export function useBookScore(
  status: LofiStatus | null,
  refresh: () => Promise<void> | void,
) {
  // The native module names books by the app's uuid, the server's for synced books.
  const bookUuid = bookNeedingScore(status) as UUID | null
  const { data: book } = useGetBookQuery(
    bookUuid ? { uuid: bookUuid } : skipToken,
  )
  const serverUuid = book?.serverUuid ?? null
  const { data: server } = useGetServerQuery(
    serverUuid ? { uuid: serverUuid } : skipToken,
  )
  const { data: accessToken } = useGetServerAccessTokenQuery(
    serverUuid ? { serverUuid } : skipToken,
  )

  // Bumped by a timer to ask again while the book stays open: nothing else changes then.
  const [again, setAgain] = useState(0)

  useEffect(() => {
    if (!bookUuid || !server || !accessToken) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const askAgainIn = (ms: number) => {
      if (!cancelled) timer = setTimeout(() => setAgain((n) => n + 1), ms)
    }
    const cleanup = () => {
      cancelled = true
      if (timer !== undefined) clearTimeout(timer)
    }
    const now = Date.now()
    const last = askedAt.get(bookUuid)
    if (last !== undefined && now - last < ASK_AGAIN_AFTER) {
      askAgainIn(last + ASK_AGAIN_AFTER - now)
      return cleanup
    }
    askedAt.set(bookUuid, now)
    void (async () => {
      try {
        const result = await fetchBookScore(
          bookUuid,
          server.baseUrl,
          accessToken,
        )
        if (result === "installed") {
          logger.info(`Lofi score for book ${bookUuid} fetched from the server`)
          await refresh()
        } else {
          askAgainIn(ASK_AGAIN_AFTER)
        }
      } catch (error) {
        // Ask again in a minute rather than in an hour.
        askedAt.delete(bookUuid)
        logger.error(`Lofi score for book ${bookUuid}: ${String(error)}`)
        askAgainIn(RETRY_AFTER)
      }
    })()
    return cleanup
  }, [bookUuid, server, accessToken, refresh, again])
}
