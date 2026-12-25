// LOFI-FORK: what a book's page says (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app.
import { bookLength } from "@/apple-look/bookProgress"
import { type BookGroup } from "@/apple-look/bookRoutes"
import { type BookWithRelations } from "@/database/books"
import { shortLength } from "@/modules/podcasts/lengths"
import { type UUID } from "@/uuid"

import { statusName } from "./bookMenu"
import { type Format, type Way, carryOn, isReadaloud } from "./carryOn"
import { timeLeft } from "./tileWords"

/** A letter of a pill's words at the normal text size, and how far they grow and shrink there. */
const PILL_LETTER = { width: 10, most: 1.4, least: 0.85 } as const
/** What a pill has beside its words: the air at its ends and the symbol. */
const PILL_REST = 66

/** The room of a pill that is as wide as the cover over it, and iOS's text size. */
export interface PillRoom {
  width: number
  scale: number
}

/** The first of these words that a pill has room for, a little smaller at most, or else the last. */
export function wordsIn(
  { width, scale }: PillRoom,
  choices: readonly [string, ...string[]],
): string {
  const { most, least } = PILL_LETTER
  const letter = PILL_LETTER.width * Math.min(most, scale) * least
  const fits = (words: string) => words.length * letter <= width - PILL_REST
  return choices.find(fits) ?? choices.at(-1) ?? choices[0]
}

/**
 * The words of the white pill: what a tap does, and how much is left of a book that is begun. In a
 * `room` that is narrow it says less.
 */
export function pillWords(
  { way }: Pick<Way, "way">,
  progress: { fraction: number; left?: number } | null,
  room?: PillRoom,
): string {
  if (!progress) return way === "listen" ? "Listen" : "Read"
  const { fraction, left } = progress
  const verb = way === "listen" ? "Resume" : "Read"
  const percent = `${verb} · ${Math.round(fraction * 100)}%`
  const whole =
    way === "listen" && left !== undefined && left >= 60
      ? `${verb} · ${timeLeft(left)}`
      : percent
  return room ? wordsIn(room, [whole, percent, verb]) : whole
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

/** What a book consists of, the most that it can do first. */
function formatsOf(
  book: Pick<BookWithRelations, "ebook" | "audiobook" | "readaloud">,
): string[] {
  return [
    isReadaloud(book) ? "Readaloud" : null,
    book.audiobook ? "Audiobook" : null,
    book.ebook ? "Ebook" : null,
  ].filter((name) => name !== null)
}

/**
 * The quiet line under the text: what the book is, whether it is on the phone and how it stands with
 * Mo ("Readaloud · On Phone · Reading"). `part` is how far a download is, 0 to 1. While nothing of
 * the book is here the white pill fetches it and says all about that.
 */
export function factsLine(
  book: Pick<
    BookWithRelations,
    "ebook" | "audiobook" | "readaloud" | "status" | "position"
  >,
  available: readonly Format[],
): { words: string[]; part?: number } {
  const look = carryOn(book) ? downloadLook(book, available) : null
  const phone =
    look?.part === undefined
      ? look?.here && look.label
      : look.label === "Waiting"
        ? "Waiting to Download"
        : `Downloading ${look.label}`
  const words = [
    formatsOf(book)[0],
    phone,
    book.status && statusName(book.status.name),
  ].filter((word) => typeof word === "string")
  return look?.part === undefined ? { words } : { words, part: look.part }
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
  const formats = formatsOf(book)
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
/** That step. */
const STEP = 1.118

/** Whether the names of those who wrote and read the book stand in one line of `width`. */
export function peopleInOneLine(words: string, width: number, scale: number) {
  return (words.length * LETTER * scale) / STEP <= width
}

/** A guess whether a text needs more than `lines` lines of `width`, before it was laid out. */
export function mayBeLonger(words: string, width: number, lines: number) {
  return words.length > Math.floor((width / LETTER) * (lines - 0.15))
}
