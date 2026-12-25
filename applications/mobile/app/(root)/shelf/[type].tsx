import { useLocalSearchParams } from "expo-router"
import { useMemo } from "react"

import { nextUp } from "@/apple-look/books/nextUp" // LOFI-FORK
import { BookGrid } from "@/components/BookGrid"
import { type BookWithRelations } from "@/database/books"
import { useListBooksQuery } from "@/store/localApi"
import { type UUID } from "@/uuid"

const EMPTY_BOOKS: BookWithRelations[] = []

type ShelfType =
  | "on-device"
  | "currently-reading"
  | "read" // LOFI-FORK
  | "next-up"
  | "start-reading"
  | "recently-added"

export const SHELF_TITLES: Record<ShelfType, string> = {
  "on-device": "Downloaded", // LOFI-FORK: Podcasts' word for it
  "currently-reading": "Currently Reading",
  read: "Read", // LOFI-FORK
  "next-up": "Next Up",
  "start-reading": "To Read", // LOFI-FORK: as the book's own page says it
  "recently-added": "Recently Added",
}

export function filterOnDevice(books: BookWithRelations[]) {
  return books
    .filter(
      (book) =>
        book.audiobook?.downloadStatus === "DOWNLOADED" ||
        book.ebook?.downloadStatus === "DOWNLOADED" ||
        book.readaloud?.downloadStatus === "DOWNLOADED",
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf(),
    )
}

export function filterCurrentlyReading(books: BookWithRelations[]) {
  return books
    .filter((book) => book.status?.name === "Reading")
    .sort((a, b) => (b.position?.timestamp ?? 0) - (a.position?.timestamp ?? 0))
}

// LOFI-FORK: the finished books had no shelf
export function filterRead(books: BookWithRelations[]) {
  return books
    .filter((book) => book.status?.name === "Read")
    .sort((a, b) => (b.position?.timestamp ?? 0) - (a.position?.timestamp ?? 0))
}

export function filterNextUp(books: BookWithRelations[]) {
  const seriesToBooks = books.reduce((acc, book) => {
    for (const s of book.series) {
      acc.set(
        s.uuid,
        (acc.get(s.uuid) ?? [])
          .concat({ position: s.position ?? 0, book })
          .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
      )
    }
    return acc
  }, new Map<UUID, { position: number; book: BookWithRelations }[]>())

  const resultBooks = new Set<BookWithRelations>()
  for (const seriesBooks of seriesToBooks.values()) {
    const lastReadBook = seriesBooks.findLast(
      (b) => b.book.status?.name === "Read",
    )
    const lastUnreadBook = seriesBooks.findLast(
      (b) => b.book.status?.name !== "Read",
    )

    if (
      lastReadBook &&
      lastUnreadBook &&
      lastReadBook.position < lastUnreadBook.position
    ) {
      resultBooks.add(lastUnreadBook.book)
    }
  }

  return Array.from(resultBooks)
}

export function filterStartReading(books: BookWithRelations[]) {
  return books
    .filter((book) => book.status?.name === "To read")
    .sort(
      (a, b) =>
        new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf(),
    )
}

export function filterRecentlyAdded(books: BookWithRelations[]) {
  return books
    .slice()
    .sort(
      (a, b) =>
        new Date(b.createdAt).valueOf() - new Date(a.createdAt).valueOf(),
    )
}

export const SHELF_FILTERS: Record<
  ShelfType,
  (books: BookWithRelations[]) => BookWithRelations[]
> = {
  "on-device": filterOnDevice,
  "currently-reading": filterCurrentlyReading,
  read: filterRead, // LOFI-FORK
  "next-up": nextUp, // LOFI-FORK: the next book of a series, not its last
  "start-reading": filterStartReading,
  "recently-added": filterRecentlyAdded,
}

export default function ShelfScreen() {
  const { type } = useLocalSearchParams() as { type: ShelfType }
  const { data: books = EMPTY_BOOKS } = useListBooksQuery()

  const title = SHELF_TITLES[type] ?? type
  const filterFn = SHELF_FILTERS[type]

  const filteredBooks = useMemo(
    () => (filterFn ? filterFn(books) : []),
    [filterFn, books],
  )

  return <BookGrid title={title} books={filteredBooks} />
}
