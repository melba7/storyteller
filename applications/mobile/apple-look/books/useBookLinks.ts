// LOFI-FORK: what Books' Library links to (see FORK.md).
import { useRouter } from "expo-router"
import {
  BookOpen,
  Bookmark,
  CircleArrowDown,
  CircleCheck,
  Clock,
  GalleryVerticalEnd,
  LibraryBig,
} from "lucide-react-native"

import { type ShelfType } from "@/apple-look/bookRoutes"
import { pushOnce } from "@/modules/podcasts/routes"
import { type LibraryLink } from "@/podcasts/LibraryRow"

import { useBooks, useShelves } from "./useBooks"

const SHELVES: readonly ShelfType[] = [
  "currently-reading",
  "read",
  "on-device",
  "next-up",
  "start-reading",
  "recently-added",
]

const SYMBOLS: Record<string, LibraryLink["symbol"]> = {
  "currently-reading": { name: "book", fallback: BookOpen },
  read: { name: "checkmark.circle", fallback: CircleCheck },
  "on-device": { name: "arrow.down.circle", fallback: CircleArrowDown },
  "next-up": { name: "books.vertical", fallback: LibraryBig },
  "start-reading": { name: "bookmark", fallback: Bookmark },
  "recently-added": { name: "clock", fallback: Clock },
} satisfies Record<ShelfType, LibraryLink["symbol"]>

const COLLECTION: LibraryLink["symbol"] = {
  name: "rectangle.stack",
  fallback: GalleryVerticalEnd,
}

/** Books' own shelves in Mo's order, and the collections, each with how many books it has. */
export function useBookLinks(): {
  shelves: LibraryLink[]
  collections: LibraryLink[]
} {
  const router = useRouter()
  const { books } = useBooks()
  const links = useShelves(books, SHELVES).map(
    ({ id, title, books: own, href }): LibraryLink => ({
      id,
      title,
      symbol: SYMBOLS[id] ?? COLLECTION,
      // Every book was added once, so that number says nothing.
      count: id === "recently-added" ? null : own.length || null,
      onPress: () => pushOnce(router, href),
    }),
  )
  return {
    shelves: links.slice(0, SHELVES.length),
    collections: links.slice(SHELVES.length),
  }
}
