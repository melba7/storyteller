// LOFI-FORK: a book cover's colour, for the player and the Continue card (see FORK.md).
import { skipToken } from "@reduxjs/toolkit/query"
import { documentDirectory } from "expo-file-system/legacy"
import { useEffect, useState } from "react"

import { type BookWithRelations } from "@/database/books"
import {
  useGetServerAccessTokenQuery,
  useGetServerQuery,
} from "@/store/localApi"
import { getCoverUrl } from "@/store/serverApi"

import { coverColor } from "./coverColor"

/** The colours read since the app started, by cover address, so none is grey twice. */
const known = new Map<string, string>()

/**
 * The main colour of the book's cover, or null while it is not known. It stays null on Android
 * and where the native module is missing. `kind` is the cover that is shown: a book can have one
 * for its audio and another for its text.
 */
export function useBookCoverColor(
  book:
    | Pick<
        BookWithRelations,
        | "uuid"
        | "serverUuid"
        | "audiobookCoverUrl"
        | "ebookCoverUrl"
        | "textCoverSha256"
        | "audioCoverSha256"
        | "serverUpdatedAt"
      >
    | null
    | undefined,
  kind: "audio" | "text" = "audio",
): string | null {
  const { data: server } = useGetServerQuery(
    book?.serverUuid ? { uuid: book.serverUuid } : skipToken,
  )
  const { data: accessToken } = useGetServerAccessTokenQuery(
    book?.serverUuid ? { serverUuid: book.serverUuid } : skipToken,
  )
  const saved = kind === "text" ? book?.ebookCoverUrl : book?.audiobookCoverUrl
  const coverUrl = saved
    ? new URL(saved, documentDirectory!).toString()
    : server && book
      ? getCoverUrl(server.baseUrl, book, kind)
      : null
  const [read, setRead] = useState<{ url: string; color: string } | null>(null)
  useEffect(() => {
    if (!coverUrl) return
    let cancelled = false
    coverColor(coverUrl, accessToken)
      .then((color) => {
        if (!color) return
        known.set(coverUrl, color)
        if (!cancelled) setRead({ url: coverUrl, color })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [coverUrl, accessToken])
  if (!coverUrl) return null
  if (read?.url === coverUrl) return read.color
  return known.get(coverUrl) ?? null
}
