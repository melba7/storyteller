// LOFI-FORK: the shelves at the end of a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { bookGroupHref } from "@/apple-look/bookRoutes"
import { SPACE } from "@/apple-look/look"
import { Shelf } from "@/components/Shelf"
import { type BookWithRelations } from "@/database/books"
import { useAfterFirstFrame } from "@/podcasts/useAfterFirstFrame"
import { useListBooksQuery } from "@/store/localApi"

import { moreBooks } from "./moreBooks"
import { useBookTab } from "./useBookTab"

/** The rest of the book's series and what else its author wrote. They wait for the page to open. */
export function MoreShelves({ book }: { book: BookWithRelations }) {
  const { data: library = [] } = useListBooksQuery()
  const tab = useBookTab()
  const ready = useAfterFirstFrame()
  const shelves = ready ? moreBooks(book, library) : []
  if (shelves.length === 0) return null
  return (
    <View style={{ gap: SPACE.shelves, paddingBottom: SPACE.shelves }}>
      {shelves.map(({ title, about, books }) => (
        <Shelf
          key={about.uuid}
          label={title}
          href={bookGroupHref(tab, about.group, about.uuid)}
          books={books}
          about={about}
        />
      ))}
    </View>
  )
}
