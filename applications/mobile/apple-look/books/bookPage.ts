// LOFI-FORK: what a book's page says (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"
import { formatTimeHuman } from "@/store/selectors/bookshelfSelectors"
import { type UUID } from "@/uuid"

import { bookLength } from "../bookProgress"
import { type BookGroup } from "../bookRoutes"
import { type Format, type OnPhone, type Way } from "./carryOn"
import { timeLeft } from "./tileWords"

/** The words of the white pill: what a tap does, and how much is left of a book that is begun. */
export function pillWords(
  { way }: Pick<Way, "way">,
  progress: { fraction: number; left?: number } | null,
): string {
  if (!progress) return way === "listen" ? "Listen" : "Read"
  const { fraction, left } = progress
  const percent = `${Math.round(fraction * 100)}%`
  if (way === "read") return `Read · ${percent}`
  return `Resume · ${left !== undefined && left >= 60 ? timeLeft(left) : percent}`
}

type Files = Partial<
  Record<
    Format,
    Pick<
      NonNullable<BookWithRelations["ebook"]>,
      "downloadStatus" | "downloadProgress"
    > | null
  >
>

export interface DownloadLook {
  label: string
  /** How far it is, 0 to 1, while it runs or waits. */
  part?: number
  /** Whether something of the book is on the phone. */
  here?: true
}

/** What the pill for the downloads says, or null for a book that has nothing to download. */
export function downloadLook(
  book: Files,
  available: readonly Format[],
): DownloadLook | null {
  if (available.length === 0) return null
  const files = available.map((format) => book[format])
  const running = files.find((file) => file?.downloadStatus === "DOWNLOADING")
  if (running) {
    const part = Math.min(1, Math.max(0, (running.downloadProgress || 0) / 100))
    return { label: `${Math.round(part * 100)}%`, part }
  }
  if (files.some((file) => file?.downloadStatus === "QUEUED")) {
    return { label: "Waiting", part: 0 }
  }
  return files.some((file) => file?.downloadStatus === "DOWNLOADED")
    ? { label: "On Phone", here: true }
    : { label: "Download" }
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

/** The line of facts under the names: "Readaloud · 11 hr 20 min". */
export function factsLine(
  book: Pick<BookWithRelations, "ebook" | "audiobook" | "readaloud">,
): string[] {
  const length = bookLength(book)
  return [
    ...(isReadaloud(book)
      ? ["Readaloud"]
      : book.audiobook && !book.ebook
        ? ["Audiobook"]
        : []),
    ...(length === null ? [] : [formatTimeHuman(length)]),
  ]
}

export interface InfoRow {
  label: string
  value: string
  /** The page of a series or a collection that a tap opens. */
  link?: { group: BookGroup; uuid: UUID }
}

const list = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

/** The rows under "Information": only what is known of the book. */
export function infoRows(
  book: Pick<
    BookWithRelations,
    | "series"
    | "collections"
    | "publicationDate"
    | "ebook"
    | "audiobook"
    | "readaloud"
  >,
): InfoRow[] {
  const length = bookLength(book)
  const year = /^\d{4}/.exec(book.publicationDate ?? "")?.[0]
  const formats = [
    isReadaloud(book) ? "Readaloud" : null,
    book.audiobook ? "Audiobook" : null,
    book.ebook ? "Ebook" : null,
  ].filter((name) => name !== null)
  return [
    ...book.series.map(({ uuid, name, position }) => ({
      label: "Series",
      value: position === null ? name : `${name}, Book ${position}`,
      link: { group: "series" as const, uuid },
    })),
    ...book.collections.map(({ uuid, name }) => ({
      label: "Collection",
      value: name,
      link: { group: "collection" as const, uuid },
    })),
    ...(length === null
      ? []
      : [{ label: "Length", value: formatTimeHuman(length) }]),
    ...(formats.length ? [{ label: "Format", value: list(formats) }] : []),
    ...(year ? [{ label: "Published", value: year }] : []),
  ]
}
