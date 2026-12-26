// LOFI-FORK: what the menus of a book offer (see docs/POLISH-DESIGN.md, FORK.md).
//
// Pure rules, so that they can be tested without the app. The same entries stand in the menu that
// opens on holding a cover, and in the "…" menu of the book's page.
import { type BookWithRelations } from "@/database/books"
import { type Status } from "@/database/statuses"
import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"
import { type UUID } from "@/uuid"

import { type Format, type Way, carryOn } from "./carryOn"

/** What a tap on an entry does. */
export type Does =
  | { what: "carryOn"; way: Way }
  | { what: "status"; status: UUID }
  | { what: "download" | "cancel" | "remove"; format: Format }

export type BookEntry = Omit<TapMenuEntry, "entries"> & {
  does?: Does
  entries?: BookEntry[]
}

type Book = Pick<
  BookWithRelations,
  "status" | "position" | "ebook" | "audiobook" | "readaloud"
>

const NAMES = {
  readaloud: "Readaloud",
  audiobook: "Audiobook",
  ebook: "Ebook",
} as const satisfies Record<Format, string>

/** One way to go on with the book. */
function wayEntry(way: Way): BookEntry {
  return way.way === "listen"
    ? {
        id: "listen",
        title: "Listen",
        icon: "headphones",
        does: { what: "carryOn", way },
      }
    : {
        id: "read",
        title: "Read",
        icon: "book",
        does: { what: "carryOn", way },
      }
}

/** One format: get it, stop getting it, or take it off the phone. `name` is said when needed. */
function downloadEntry(book: Book, format: Format, name: string): BookEntry {
  const status = book[format]?.downloadStatus
  const id = `download-${format}`
  if (status === "DOWNLOADED") {
    return {
      id,
      title: name ? `Remove ${name}` : "Remove Download",
      icon: "trash",
      destructive: true,
      does: { what: "remove", format },
    }
  }
  if (status === "DOWNLOADING" || status === "QUEUED") {
    return {
      id,
      title: name ? `Cancel ${name}` : "Cancel Download",
      icon: "xmark",
      does: { what: "cancel", format },
    }
  }
  return {
    id,
    title: name ? `Download ${name}` : "Download",
    icon: "arrow.down.circle",
    // The readaloud holds the other two, so they are not fetched beside it.
    ...(format !== "readaloud" &&
    book.readaloud?.downloadStatus === "DOWNLOADED"
      ? { disabled: true }
      : {}),
    does: { what: "download", format },
  }
}

/** What can be fetched or taken away, by name where there is more than one. */
export function downloadEntries(
  book: Book,
  available: readonly Format[],
): BookEntry[] {
  const several = available.length > 1
  return available.map((format) =>
    downloadEntry(book, format, several ? NAMES[format] : ""),
  )
}

/** What the app calls a status: the server's own "To read" in title case, any other as it is. */
export function statusName(name: string): string {
  return name === "To read" ? "To Read" : name
}

/** The reading statuses, with a check at the book's. */
export function statusEntries(
  book: Pick<Book, "status">,
  statuses: readonly Pick<Status, "uuid" | "name">[],
): BookEntry[] {
  return statuses.map(({ uuid, name }) => ({
    id: `status-${uuid}`,
    title: statusName(name),
    ...(uuid === book.status?.uuid ? { on: true } : {}),
    does: { what: "status", status: uuid },
  }))
}

/**
 * The menu that opens on holding a cover. It goes on with the book first, the way it was left, and
 * then the other way: most covers have no button of their own.
 */
export function bookMenu(
  book: Book,
  {
    statuses,
    available,
  }: {
    statuses: Parameters<typeof statusEntries>[1]
    available: readonly Format[]
  },
): BookEntry[] {
  const ways = carryOn(book)
  const downloads = downloadEntries(book, available)
  return [
    ...(ways ? [wayEntry(ways.now)] : []),
    ...(ways?.other ? [wayEntry(ways.other)] : []),
    ...(statuses.length
      ? [
          {
            id: "reading-status",
            title: "Reading Status",
            icon: "bookmark",
            entries: statusEntries(book, statuses),
          },
        ]
      : []),
    ...(downloads.length > 1
      ? [
          {
            id: "downloads",
            title: "Downloads",
            icon: "arrow.down.circle",
            entries: downloads,
          },
        ]
      : downloads),
  ]
}

/**
 * The "…" menu of a book's page. The page's buttons go on with the book, so all the rest stands here,
 * in sight and not behind one more tap: how the book stands with Mo, and what is on the phone.
 */
export function pageMenu(
  book: Book,
  { statuses, available }: Parameters<typeof bookMenu>[1],
): { title: string; entries: BookEntry[] }[] {
  return [
    { title: "Reading Status", entries: statusEntries(book, statuses) },
    { title: "Downloads", entries: downloadEntries(book, available) },
  ].filter(({ entries }) => entries.length > 0)
}

/** The entry with this id, wherever it stands in the menu. */
export function entryOf(
  entries: readonly BookEntry[],
  id: string,
): BookEntry | undefined {
  for (const entry of entries) {
    if (entry.id === id) return entry
    const inside = entry.entries && entryOf(entry.entries, id)
    if (inside) return inside
  }
  return undefined
}

/**
 * The menu as iOS reads it (modules/podcasts/ios/TapMenuEntries.swift): only words, from which it
 * makes the menu when it opens.
 */
export function heldEntries(entries: readonly BookEntry[]): string {
  return JSON.stringify(entries, (key, value: unknown) =>
    key === "does" ? undefined : value,
  )
}
