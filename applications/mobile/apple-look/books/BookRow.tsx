// LOFI-FORK: a book in a list: its cover, its title and one quiet line (see FORK.md).
import { View } from "react-native"

import { BookTileLink } from "@/apple-look/BookTileLink"
import { BUTTON, SPACE } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { PressableScale } from "@/podcasts/PressableScale"

import { BookCover } from "./BookCover"
import { BookWords } from "./BookWords"
import { CarryOnButton } from "./CarryOnButton"
import { useBookFacts } from "./useBookFacts"

/**
 * It opens the book, holds its menu and has the button that carries on, as the book's tile. `width`
 * is the row's own: the link around it takes none by itself. `cover` is the cover's width. `result`
 * is a row among what a search found.
 */
export function BookRow({
  book,
  width,
  cover,
  tab,
  result = false,
}: {
  book: BookWithRelations
  width: number
  cover: number
  tab: readonly string[]
  result?: boolean
}) {
  const { words, now, part, link, said } = useBookFacts(book, tab)
  return (
    <View className="flex-row items-center" style={{ width }}>
      <BookTileLink {...link}>
        <PressableScale
          {...said}
          size="row"
          style={{
            width: now ? width - BUTTON.touch : width,
            flexDirection: "row",
            alignItems: "center",
            gap: SPACE.besidePicture,
          }}
        >
          <BookCover book={book} width={cover} />
          <View className="min-w-0 flex-1 gap-0.5 pr-2">
            <BookWords
              place={result ? "result" : "row"}
              title={book.title}
              words={words}
            />
          </View>
        </PressableScale>
      </BookTileLink>
      {now ? (
        <CarryOnButton book={book} way={now} part={part} place="row" />
      ) : null}
    </View>
  )
}
