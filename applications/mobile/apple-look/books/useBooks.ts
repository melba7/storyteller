// LOFI-FORK: the books that the pages of Books are made of (see FORK.md).
import { useEffect, useMemo, useRef } from "react"

import { SHELF_FILTERS, SHELF_TITLES } from "@/app/(root)/shelf/[type]"
import {
  type ShelfType,
  bookGroupHref,
  shelfHref,
} from "@/apple-look/bookRoutes"
import { type BookWithRelations } from "@/database/books"
import { type Collection } from "@/database/collections"
import { useIsFocused } from "@/hooks/useIsFocused"
import { useListBooksQuery, useListCollectionsQuery } from "@/store/localApi"

import { useBookTab } from "./useBookTab"

const NO_BOOKS: BookWithRelations[] = []
const NO_COLLECTIONS: Collection[] = []

/**
 * All books on the phone and on the servers, and whether they have been read yet. A page behind
 * another keeps the books it had: it is not drawn again with every sentence that is listened to.
 */
export function useBooks() {
  const { data: live = NO_BOOKS, isSuccess, isError } = useListBooksQuery()
  const kept = useRef(live)
  const isFocused = useIsFocused()
  // A page that opens before the books are read (the widget starts the app with the player) has
  // none to keep. Without the live ones it said that there are no books.
  const shows = isFocused || kept.current.length === 0
  useEffect(() => {
    if (shows) kept.current = live
  }, [shows, live])
  return {
    books: shows ? live : kept.current,
    state: isSuccess
      ? ("read" as const)
      : isError
        ? ("failed" as const)
        : ("reading" as const),
  }
}

/** The shelves of Home, in Mo's order: what is read now and what was read come first. */
const HOME_SHELVES: readonly ShelfType[] = [
  "currently-reading",
  "read",
  "on-device",
  "next-up",
  "start-reading",
]

export interface BookShelf {
  id: string
  title: string
  books: BookWithRelations[]
  href: ReturnType<typeof shelfHref> | ReturnType<typeof bookGroupHref>
}

/** Books' own shelves and then the collections, each with its books and the page behind it. */
export function useShelves(
  books: BookWithRelations[],
  types: readonly ShelfType[] = HOME_SHELVES,
): BookShelf[] {
  const tab = useBookTab()
  const { data: collections = NO_COLLECTIONS } = useListCollectionsQuery()
  return useMemo(
    () => [
      ...types.map((type) => ({
        id: type,
        title: SHELF_TITLES[type],
        books: SHELF_FILTERS[type](books),
        href: shelfHref(tab, type),
      })),
      ...collections.map(({ uuid, name }) => ({
        id: uuid,
        title: name,
        books: SHELF_FILTERS["recently-added"](
          books.filter((book) => book.collections.some((c) => c.uuid === uuid)),
        ),
        href: bookGroupHref(tab, "collection", uuid),
      })),
    ],
    [books, types, collections, tab],
  )
}
