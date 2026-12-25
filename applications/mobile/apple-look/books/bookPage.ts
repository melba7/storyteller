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
 * The words of the white pill: only what a tap does. With the time that is left it would be 275
 * wide, where Apple's is 204, so in every window the quiet line says how far one is.
 */
export function pillWords({ way }: Pick<Way, "way">, begun: boolean): string {
  if (way === "read") return "Read"
  return begun ? "Resume" : "Listen"
}

type Progress = { fraction: number; left?: number } | null

/**
 * How far one is in a book that is begun: the time that is left of one that is listened to, as on
 * Home's card, and how much is read of any other. It never breaks at the end of a line. `write` is
 * `spokenLength` for VoiceOver.
 */
export function howFar(
  way: Way["way"] | undefined,
  progress: Progress,
  write = shortLength,
): string | null {
  if (!progress) return null
  const { fraction, left = 0 } = progress
  const words =
    way !== "read" && left >= 60
      ? `${write(left)} left`
      : `${Math.round(fraction * 100)}% read`
  return words.replaceAll(" ", "\u00a0")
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

const WAITING = "Waiting"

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
    return { label: WAITING, part: 0 }
  }
  if (files.some((file) => file?.downloadStatus === "DOWNLOADED")) {
    return { label: "Downloaded", here: true }
  }
  return files.some((file) => file?.downloadStatus === "ERROR")
    ? { label: "Try Again", failed: true }
    : { label: "Download" }
}

/** The same where there is room for it: "Downloading · 0%" from the first moment on. */
export function downloadWords({ label, part }: DownloadLook): string {
  const runs = part !== undefined && label !== WAITING
  return runs ? `Downloading · ${label}` : label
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
 * Mo ("Readaloud · Downloaded · To Read"). It ends with how far one is, which says "Reading" too.
 * `part` is how far a download is, 0 to 1. While nothing of the book is here the white pill fetches
 * it and says all about that.
 */
export function factsLine(
  book: Pick<
    BookWithRelations,
    "ebook" | "audiobook" | "readaloud" | "status" | "position"
  >,
  available: readonly Format[],
  progress: Progress,
): { words: string[]; part?: number } {
  const ways = carryOn(book)
  const look = ways ? downloadLook(book, available) : null
  const phone =
    look?.part === undefined
      ? look?.here && look.label
      : look.label === "Waiting"
        ? "Waiting to Download"
        : `Downloading ${look.label}`
  const status = book.status && statusName(book.status.name)
  const words = [
    formatsOf(book)[0],
    phone,
    progress && status === "Reading" ? null : status,
    howFar(ways?.now.way, progress),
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
  /** What VoiceOver reads, where that is more than `value`. */
  said?: string
  /** The pages it opens: one at once, more by a menu. */
  links?: PageLink[]
  /** It can be many names, so it has the whole row. */
  whole?: boolean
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

/**
 * What stands under "Information": only what is known of the book. The short facts come first, and
 * the kind of the book is one word, as in the page's quiet line.
 */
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
  const [format] = formats
  const collections = named("collection", book.collections)
  const tags = named("tag", book.tags)
  return [
    linked("Series", series),
    format
      ? {
          label: "Format",
          value: format,
          ...(formats.length > 1 ? { said: and(formats) } : {}),
        }
      : null,
    length === null ? null : { label: "Length", value: shortLength(length) },
    year ? { label: "Published", value: year } : null,
    linked(collections.length > 1 ? "Collections" : "Collection", collections, {
      whole: true,
    }),
    linked(tags.length > 1 ? "Tags" : "Tag", tags, { whole: true }),
  ].filter((row) => row !== null)
}

function linked(
  label: string,
  links: PageLink[],
  more: Pick<InfoRow, "whole"> = {},
): InfoRow | null {
  return links.length
    ? { label, value: inOneLine(links), links, ...more }
    : null
}
