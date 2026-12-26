// LOFI-FORK: which way a book goes on, by ear or by eye (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"

export type Format = "ebook" | "audiobook" | "readaloud"

export type OnPhone = Partial<
  Record<
    Format,
    Pick<NonNullable<BookWithRelations["ebook"]>, "downloadStatus"> | null
  >
>

export type OpenBook = OnPhone & Partial<Pick<BookWithRelations, "position">>

/** One way to go on with a book, and the files on the phone that do it. */
export interface Way {
  way: "listen" | "read"
  format: Format
}

/** The ways that the book's files on the phone allow. A readaloud is for the ear and the eye. */
export function waysOf(book: OnPhone): { listen?: Way; read?: Way } {
  const has = (format: Format) => book[format]?.downloadStatus === "DOWNLOADED"
  const both: Format | null = has("readaloud") ? "readaloud" : null
  const heard = both ?? (has("audiobook") ? "audiobook" : null)
  const seen = both ?? (has("ebook") ? "ebook" : null)
  return {
    ...(heard ? { listen: { way: "listen", format: heard } } : {}),
    ...(seen ? { read: { way: "read", format: seen } } : {}),
  }
}

/** Whether the words of the book light up while it is read aloud. */
export function isReadaloud({
  readaloud,
}: {
  readaloud?:
    | (OnPhone["readaloud"] & { status?: string | null | undefined })
    | null
    | undefined
}): boolean {
  return (
    readaloud?.status === "ALIGNED" ||
    readaloud?.downloadStatus === "DOWNLOADED"
  )
}

/**
 * Whether the book was last read with the eyes. The reader's places have the number of a position
 * in the text. The voice's have none, and an audiobook's lie in a sound file.
 */
function leftInText(position: OpenBook["position"]): boolean {
  const locator = position?.locator
  if (!locator || locator.type?.startsWith("audio/")) return false
  return locator.locations?.position !== undefined
}

/**
 * How the book goes on the way it was left, with the other way if its files allow that too. Null
 * for a book that is not on the phone.
 */
export function carryOn(book: OpenBook): { now: Way; other?: Way } | null {
  const { listen, read } = waysOf(book)
  if (listen && read) {
    return leftInText(book.position)
      ? { now: read, other: listen }
      : { now: listen, other: read }
  }
  const now = listen ?? read
  return now ? { now } : null
}
