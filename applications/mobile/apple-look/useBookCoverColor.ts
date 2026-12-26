// LOFI-FORK: a book cover's colours, for its page, its card and its player (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { useEffect, useMemo, useState } from "react"

import {
  useGetServerAccessTokenQuery,
  useGetServerQuery,
} from "@/store/localApi"

import { coverColor, keptCover } from "./coverColor"
import {
  CAN_MEASURE,
  type CoverKind,
  type CoverOfBook,
  bookCoverName,
  bookCoverUrl,
  measureCover,
} from "./coverMain"
import { type CoverColors, coverPalette, mainOfAverage } from "./coverPalette"
import { useMainColor } from "./useCoverColors"

type Book = CoverOfBook | null | undefined

/** The averages read since the app started, by cover address, so none is grey twice. */
const averages = new Map<string, string>()

/** Where the cover is, with the login that its server asks for. */
function useBookCover(book: Book, kind: CoverKind) {
  const { data: server } = useGetServerQuery(
    book?.serverUuid ? { uuid: book.serverUuid } : skipToken,
  )
  const { data: accessToken } = useGetServerAccessTokenQuery(
    book?.serverUuid ? { serverUuid: book.serverUuid } : skipToken,
  )
  return { url: book ? bookCoverUrl(book, kind, server) : null, accessToken }
}

/**
 * The colours of a book's cover, or null until they are known. `kind` is the cover that is shown.
 * The books on the shelves are measured ahead of time (measureAhead.ts), so a book's page has its
 * colour in the first frame.
 */
export function useBookCoverColors(
  book: Book,
  kind: CoverKind,
): CoverColors | null {
  const name = book ? bookCoverName(book, kind) : null
  const main = useMainColor(name)
  const { url, accessToken } = useBookCover(book, kind)
  const missing = main === undefined
  useEffect(() => {
    if (missing && name && url)
      void measureCover(name, () => keptCover(url, accessToken))
  }, [missing, name, url, accessToken])
  const average = useBookCoverColor(CAN_MEASURE ? null : book, kind)
  return useMemo(() => {
    const color = main ?? (average ? mainOfAverage(average) : null)
    return color && coverPalette(color)
  }, [main, average])
}

/**
 * The average colour of the book's cover, or null while it is not known. It stays null on Android
 * and where the native module is missing. `useBookCoverColors` has the livelier colours.
 */
export function useBookCoverColor(
  book: Book,
  kind: CoverKind = "audio",
): string | null {
  const { url, accessToken } = useBookCover(book, kind)
  const [read, setRead] = useState<{ url: string; color: string } | null>(null)
  useEffect(() => {
    if (!url) return
    let cancelled = false
    coverColor(url, accessToken)
      .then((color) => {
        if (!color) return
        averages.set(url, color)
        if (!cancelled) setRead({ url, color })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [url, accessToken])
  if (!url) return null
  if (read?.url === url) return read.color
  return averages.get(url) ?? null
}
