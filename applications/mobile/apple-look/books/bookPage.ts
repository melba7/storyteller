// LOFI-FORK: what a book's page says (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { bookLength } from "@/apple-look/bookProgress"
import { type BookGroup } from "@/apple-look/bookRoutes"
import { BUTTON, SPACE } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { shortLength } from "@/modules/podcasts/lengths"
import { type UUID } from "@/uuid"

import { type CoverKind } from "./bookSizes"
import { type Format, type OnPhone, type Way } from "./carryOn"
import { timeLeft } from "./tileWords"

/** Between the buttons and the title where they stand over each other. */
export const OVER_TITLE = 18
/** And between the fold of the half folded phone and what begins under it. */
const UNDER_FOLD = 12

/**
 * How far under the buttons the title begins. While the phone is half folded and upright, `fold`
 * says how far down the fold lies: the cover and its buttons stand over it and all words under it.
 * `top` is where the cover starts, and `cover` how high it is.
 */
export function overTitle(
  { top, cover }: { top: number; cover: number },
  fold: number | null,
): number {
  const end = top + cover + SPACE.gridRows + BUTTON.height
  // On a page that is laid out so low nothing can be kept clear of it.
  if (fold === null || end > fold) return OVER_TITLE
  return Math.max(OVER_TITLE, fold + UNDER_FOLD - end)
}
/**
 * On the open phone, from the glass's upper edge: the cover and its buttons stand in the middle of
 * what the mini player leaves, and the title's capitals begin on the line of the cover's edge. The
 * names under it can be touched there. Higher up iOS keeps every touch for its bar.
 */
export const BESIDE = { cover: 68, title: 62, underCover: 24 } as const

/**
 * How wide the cover at the top is. It has two fifths of the page's height, and beside the words on
 * the open phone nearly all that is over the white pill and the mini player.
 */
export function pageCover(
  room: { width: number; height: number },
  kind: CoverKind,
  beside: boolean,
): number {
  const most = beside ? room.height * 0.6 : Math.min(270, room.height * 0.4)
  const height = Math.max(150, Math.floor(most / 3) * 3)
  // A square one of the same height would look twice as large as a book.
  return kind === "text"
    ? (height * 2) / 3
    : Math.min(room.width, Math.round(height * 0.84))
}

/**
 * How wide the cover is in a low window (a closed iPhone Duo or an iPhone on its side), where it
 * stands beside the words. `free` is what the bars leave under the cover's upper edge: it is not
 * higher than that, so nothing of it lies under the mini player when the page opens.
 */
export function lowCover(free: number, kind: CoverKind): number {
  const height = 3 * Math.floor(Math.min(270, Math.max(150, free)) / 3)
  return kind === "text" ? (height * 2) / 3 : Math.round(height * 0.84)
}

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
  /** The last try did not get to its end, and nothing of the book is here. */
  failed?: true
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
  if (files.some((file) => file?.downloadStatus === "DOWNLOADED")) {
    return { label: "On Phone", here: true }
  }
  return files.some((file) => file?.downloadStatus === "ERROR")
    ? { label: "Try Again", failed: true }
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

/** The line of facts under the names: "Readaloud", "11h 20m". */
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
    ...(length === null ? [] : [shortLength(length)]),
  ]
}

/** Something with a page of its own, and what VoiceOver reads for it. */
export interface PageLink {
  group: BookGroup
  uuid: UUID
  name: string
  said: string
}

export interface InfoRow {
  label: string
  value: string
  /** The pages it opens: one at once, more by a menu. */
  links?: PageLink[]
}

const named = (
  group: BookGroup,
  things: readonly { uuid: UUID; name: string }[],
): PageLink[] =>
  things.map(({ uuid, name }) => ({
    group,
    uuid,
    name,
    said: `Open ${group} ${name}`,
  }))

/** Those who wrote and read the book, each with their other books. */
export const peopleLinks = (
  book: Pick<BookWithRelations, "authors" | "narrators">,
) => ({
  authors: named("author", book.authors),
  narrators: named("narrator", book.narrators),
})

const inOneLine = (links: PageLink[]) =>
  links.map(({ name }) => name).join(", ")

const and = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`

/** What stands under "Information": only what is known of the book. */
export function infoRows(
  book: Pick<
    BookWithRelations,
    | "series"
    | "collections"
    | "tags"
    | "publicationDate"
    | "ebook"
    | "audiobook"
    | "readaloud"
  >,
): InfoRow[] {
  const series = book.series.map(({ uuid, name, position }) => ({
    group: "series" as const,
    uuid,
    name: position === null ? name : `${name}, Book ${position}`,
    said:
      position === null
        ? `Open series ${name}`
        : `Open series ${name}, book ${position}`,
  }))
  const length = bookLength(book)
  const year = /^\d{4}/.exec(book.publicationDate ?? "")?.[0]
  const formats = [
    isReadaloud(book) ? "Readaloud" : null,
    book.audiobook ? "Audiobook" : null,
    book.ebook ? "Ebook" : null,
  ].filter((name) => name !== null)
  return [
    linked("Series", series),
    linked(
      book.collections.length > 1 ? "Collections" : "Collection",
      named("collection", book.collections),
    ),
    linked(book.tags.length > 1 ? "Tags" : "Tag", named("tag", book.tags)),
    length === null ? null : { label: "Length", value: shortLength(length) },
    formats.length ? { label: "Format", value: and(formats) } : null,
    year ? { label: "Published", value: year } : null,
  ].filter((row) => row !== null)
}

function linked(label: string, links: PageLink[]): InfoRow | null {
  return links.length ? { label, value: inOneLine(links), links } : null
}

/** What a letter of the text is wide, with Bold Text and one step larger. */
const LETTER = 8.6

/** A guess whether a text needs more than `lines` lines of `width`, before it was laid out. */
export function mayBeLonger(words: string, width: number, lines: number) {
  return words.length > Math.floor((width / LETTER) * (lines - 0.15))
}
