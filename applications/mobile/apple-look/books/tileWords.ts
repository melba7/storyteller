// LOFI-FORK: the one quiet line under a book's title (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookGroup } from "@/apple-look/bookRoutes"
import { type BookWithRelations } from "@/database/books"
import { shortLength, spokenLength } from "@/modules/podcasts/lengths"
import { type UUID } from "@/uuid"

import { isReadaloud } from "./carryOn"

type Book = Pick<
  BookWithRelations,
  "status" | "authors" | "ebook" | "audiobook" | "readaloud"
> &
  Partial<Pick<BookWithRelations, "series" | "publicationDate">>

/** The author or the series whose page the book stands on. */
export interface About {
  group: BookGroup
  uuid: UUID
}

export interface TileWords {
  text: string
  /**
   * The small sign before the words: a ring that fills while the book is fetched (0 to 1), a mark
   * for a download that failed, or a check for a book that is read.
   */
  sign?: { ring: number } | "failed" | "read"
  /** What VoiceOver reads, where the words alone say too little. */
  said?: string
}

/**
 * How long a book goes on, for a line that has room for two words: "42m left", and in whole hours
 * from an hour on, "12h left". `write` is `spokenLength` for VoiceOver.
 */
export function timeLeft(seconds: number, write = shortLength): string {
  const minutes = Math.round(seconds / 60)
  const about = minutes < 60 ? seconds : Math.round(minutes / 60) * 3600
  return `${write(about)} left`
}

/** What a book is, the most that it can do first. VoiceOver says it for every book. */
export function kindOf(
  book: Pick<Book, "ebook" | "audiobook" | "readaloud">,
): "Readaloud" | "Audiobook" | "Ebook" | null {
  if (isReadaloud(book)) return "Readaloud"
  if (book.audiobook) return "Audiobook"
  return book.ebook ? "Ebook" : null
}

type Library = readonly Parameters<typeof kindOf>[0][]

/** The library that was asked last. Every list of a page asks for the same one. */
let asked: { books: Library; most: boolean } | undefined

/**
 * Whether most books of the library can be heard. Only there a book that is a text alone is the
 * exception and has a small mark: a mark on nearly every cover marks nothing.
 */
export function mostCanBeHeard(books: Library): boolean {
  if (asked?.books !== books) {
    const heard = books.filter((book) => book.audiobook || isReadaloud(book))
    asked = { books, most: 2 * heard.length > books.length }
  }
  return asked.most
}

/** The download that is under way or waits, the running one first, or that failed. */
function download(book: Book): TileWords | null {
  const files = [book.readaloud, book.audiobook, book.ebook]
  const running = files.find((file) => file?.downloadStatus === "DOWNLOADING")
  if (running) {
    const part = Math.min(1, Math.max(0, (running.downloadProgress || 0) / 100))
    const percent = `${Math.round(part * 100)}%`
    return {
      text: percent,
      sign: { ring: part },
      said: `Downloading, ${percent}`,
    }
  }
  const some = (status: string) =>
    files.some((file) => file?.downloadStatus === status)
  if (some("QUEUED")) {
    return { text: "Waiting", sign: { ring: 0 }, said: "Waiting to download" }
  }
  // Nothing is missing where the book can be opened another way.
  return some("ERROR") && !some("DOWNLOADED")
    ? { text: "Failed", sign: "failed", said: "The download failed" }
    : null
}

/**
 * Who wrote it. A page that has the author's name as its title says when the book came out instead,
 * and a series' page which book it is.
 */
function ownLine({ authors, series, publicationDate }: Book, about?: About) {
  if (about?.group === "author") {
    return /^\d{4}/.exec(publicationDate ?? "")?.[0] ?? ""
  }
  const position =
    about?.group === "series"
      ? series?.find(({ uuid }) => uuid === about.uuid)?.position
      : null
  return position ? `Book ${position}` : (authors[0]?.name ?? "")
}

/**
 * The line under the title of a page of books: how many there are. The covers of a series say which
 * book each of them is, so their author stands here, where all of them have the same.
 */
export function countLine(
  books: readonly Pick<Book, "authors">[],
  about?: About,
): string {
  const count = `${books.length} ${books.length === 1 ? "book" : "books"}`
  if (about?.group !== "series") return count
  const writers = new Set(
    books.map(({ authors }) => authors.map(({ name }) => name).join(", ")),
  )
  const [writer] = writers
  return writers.size === 1 && writer ? `${count} · ${writer}` : count
}

/**
 * What stands under the title: how far a download is, else how much of a book that is begun is
 * left, else who wrote it. A book that is read says so after a small check, and keeps its author: a
 * check right before a name would say something about the author.
 */
export function tileWords(
  book: Book,
  progress: { fraction: number; left?: number } | null,
  about?: About,
): TileWords {
  const fetched = download(book)
  if (fetched) return fetched
  if (progress) {
    const { fraction, left } = progress
    if (left !== undefined && left >= 60) {
      return { text: timeLeft(left), said: timeLeft(left, spokenLength) }
    }
    const percent = `${Math.round(fraction * 100)}%`
    return { text: percent, said: `${percent} read` }
  }
  const line = ownLine(book, about)
  if (book.status?.name !== "Read") return { text: line }
  return {
    text: line ? `Read · ${line}` : "Read",
    sign: "read",
    said: line ? `Read, ${line}` : "Read",
  }
}
