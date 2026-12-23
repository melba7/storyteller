// LOFI-FORK: what the top of a book's page offers (see FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { type BookWithRelations } from "@/database/books"

export type Format = "ebook" | "audiobook" | "readaloud"

type FormatState = {
  downloadStatus: NonNullable<BookWithRelations["ebook"]>["downloadStatus"]
  downloadProgress: number
}

type Book = Partial<Record<Format, FormatState | null>>

/** What a press on a format does, as the page has always had it. */
type Action = "download" | "cancel" | "remove"

const downloaded = (book: Book, format: Format) =>
  book[format]?.downloadStatus === "DOWNLOADED"

const running = (book: Book, format: Format) => {
  const status = book[format]?.downloadStatus
  return status === "DOWNLOADING" || status === "QUEUED"
}

const actionFor = (book: Book, format: Format): Action =>
  running(book, format)
    ? "cancel"
    : downloaded(book, format)
      ? "remove"
      : "download"

const words = (format: Format, action: Action) =>
  action === "cancel"
    ? `Cancel ${format} download`
    : action === "remove"
      ? `Remove ${format}`
      : `Download ${format}`

/** "Listen · 35%", once that far in. */
function withPercent(word: string, fraction: number | null) {
  const percent = Math.round((fraction ?? 0) * 100)
  return percent > 0 ? `${word} · ${percent}%` : word
}

/** The audio to play from the phone, with how far one is. */
export function listenPill(book: Book, fraction: number | null) {
  const format: Format | null = downloaded(book, "readaloud")
    ? "readaloud"
    : downloaded(book, "audiobook")
      ? "audiobook"
      : null
  if (!format) return null
  return { format, label: withPercent("Listen", fraction) }
}

/** The text to read from the phone, with how far one is when no Listen beside it says so. */
export function readPill(book: Book, fraction: number | null) {
  const format: Format | null = downloaded(book, "readaloud")
    ? "readaloud"
    : downloaded(book, "ebook")
      ? "ebook"
      : null
  if (!format) return null
  const alone = !listenPill(book, null)
  return { format, label: alone ? withPercent("Read", fraction) : "Read" }
}

/**
 * The status square's symbol. A book that is finished has the status "Read", which looks like the
 * Read button above it, so it gets a sign of its own.
 */
export function statusSymbol(status: string) {
  if (status === "Read") return "finished"
  return status === "To read" ? "later" : "reading"
}

/** How far the download under way is, in whole percent; the running one before a waiting one. */
function progressOf(book: Book, available: readonly Format[]) {
  const format =
    available.find((f) => book[f]?.downloadStatus === "DOWNLOADING") ??
    available.find((f) => book[f]?.downloadStatus === "QUEUED")
  if (!format) return null
  const percent = Math.round(book[format]?.downloadProgress ?? 0)
  return {
    percent: Math.min(100, Math.max(0, percent || 0)),
    waiting: book[format]?.downloadStatus === "QUEUED",
  }
}

/** The Download square: one format acts at once, more open a menu. */
export function downloadSquare(book: Book, available: readonly Format[]) {
  const [only, ...others] = available
  if (!only) return null
  const at = progressOf(book, available)
  const label = at
    ? at.waiting
      ? "Queued"
      : `${at.percent}%`
    : available.some((format) => downloaded(book, format))
      ? "On phone"
      : "Download"
  const progress = at?.percent ?? null
  if (others.length) {
    return {
      menu: true as const,
      label,
      accessibilityLabel: "Open download options",
      progress,
    }
  }
  const action = actionFor(book, only)
  return {
    menu: false as const,
    format: only,
    action,
    label,
    accessibilityLabel: words(only, action),
    progress,
  }
}

/** The one wide button of a book with nothing on the phone. */
export function downloadPill(book: Book, available: readonly Format[]) {
  if (listenPill(book, null) || readPill(book, null)) return null
  const square = downloadSquare(book, available)
  if (!square) return null
  if (square.menu) {
    return {
      ...square,
      label:
        square.progress === null
          ? "Download"
          : `Downloading · ${square.progress}%`,
      // Not the square's words: two buttons must not share them.
      accessibilityLabel: "Download book",
    }
  }
  return {
    ...square,
    label: square.action === "cancel" ? "Cancel download" : "Download",
  }
}

/** The entries of the downloads menu, one for each format. */
export function downloadEntries(book: Book, available: readonly Format[]) {
  return available.map((format) => {
    const action = actionFor(book, format)
    return {
      format,
      title: words(format, action),
      action,
      // The readaloud holds the other two, so they are not fetched beside it.
      disabled: format !== "readaloud" && downloaded(book, "readaloud"),
    }
  })
}

/** The rule of the cover's readaloud badge (components/BookThumbnail.tsx). */
export function hasReadaloudBadge(book: {
  readaloud?: {
    status?: string | null
    downloadStatus?: string
  } | null
}) {
  return (
    book.readaloud?.status === "ALIGNED" ||
    book.readaloud?.downloadStatus === "DOWNLOADED"
  )
}

/** "The River Books, book 2.5", for each series the book is in. */
export function seriesLine(
  series: readonly { name: string; position: number | null }[],
) {
  return series
    .map(({ name, position }) =>
      position === null ? name : `${name}, book ${position}`,
    )
    .join(" · ")
}

/**
 * How much of the cover's box is blank, to be taken back with negative margins. Below the cover
 * the download ring keeps its room: it ends 12 % of the height above the box's foot.
 */
export function coverTrim(
  { width, height }: { width: number; height: number },
  audioOnly: boolean,
) {
  // A lone audiobook cover is a full-width square; the others are drawn at 80 %.
  const blank = audioOnly ? (height - width) / 2 : height * 0.1
  return {
    top: Math.floor(blank),
    bottom: Math.max(0, Math.floor(blank - height * 0.12)),
  }
}
