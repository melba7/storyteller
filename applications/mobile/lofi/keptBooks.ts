// LOFI-FORK: books that stay on the phone when they leave their server (see FORK.md).
import { copyAsync, documentDirectory } from "expo-file-system/legacy"
import { Image } from "expo-image"

import { type BookWithRelations } from "@/database/books"
import { describeError } from "@/describeError"
import { logger } from "@/logger"
import { ensureCoversDirectory } from "@/store/persistence/files"

type BookWithAnnotations = Pick<
  BookWithRelations,
  "audiobook" | "ebook" | "readaloud"
> & { bookmarks: unknown[]; highlights: unknown[] }

/** The listener still has this book, or something of their own in it. */
export function staysWithoutServer(book: BookWithAnnotations) {
  return (
    book.audiobook?.downloadStatus === "DOWNLOADED" ||
    book.ebook?.downloadStatus === "DOWNLOADED" ||
    book.readaloud?.downloadStatus === "DOWNLOADED" ||
    book.bookmarks.length > 0 ||
    book.highlights.length > 0
  )
}

/**
 * Copies a cover of the server out of the phone's image cache to `localUrl`: iOS may empty that
 * cache, and its folder moves when the app is updated. Returns the place as the book's row keeps
 * it, or null when the phone never showed the cover.
 */
export async function keepCover(serverUrl: string, localUrl: string) {
  try {
    const cached = await Image.getCachePathAsync(serverUrl)
    if (!cached) return null
    await ensureCoversDirectory()
    await copyAsync({
      from: new URL(cached, "file://").toString(),
      to: localUrl,
    })
    return localUrl.replace(documentDirectory!, "")
  } catch (error) {
    logger.error(`Failed to keep a book's cover: ${describeError(error)}`)
    return null
  }
}
