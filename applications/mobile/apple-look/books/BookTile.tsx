// LOFI-FORK: a book on a shelf or in a grid (see docs/POLISH-DESIGN.md, FORK.md).
import { PixelRatio, View } from "react-native"

import { BookTileLink } from "@/apple-look/BookTileLink"
import { SPACE } from "@/apple-look/look"
import { type Tone } from "@/apple-look/tone"
import { type BookWithRelations } from "@/database/books"
import { PressableScale } from "@/podcasts/PressableScale"

import { BookCover } from "./BookCover"
import { BookWords } from "./BookWords"
import { CarryOnButton } from "./CarryOnButton"
import { coverHeight, coverKind, underCover } from "./bookSizes"
import { type About, type TileWords } from "./tileWords"
import { useBookFacts } from "./useBookFacts"

const NO_WORDS: TileWords = { text: "" }

/**
 * One cover, which nothing stands on, its title on up to two lines and one quiet line. A tap opens
 * the book, and holding it opens its menu, which goes on with the book first. `room` is as high as
 * the highest cover of its row, so that all covers stand on one line. `tab` comes from
 * `useBookTab()`.
 */
export function BookTile({
  book,
  width,
  room,
  tab,
  about,
  tone,
  button = false,
  marks = false,
}: {
  book: BookWithRelations
  width: number
  room: number
  tab: readonly string[]
  /** What the page's title names already. */
  about?: About | undefined
  /** The colours of the page, where that is not the app's own. */
  tone?: Tone | undefined
  /**
   * The line under the cover ends with a round button that goes on the way the book was left. Only
   * Home's "Currently Reading" has it, where that is what one does every day.
   */
  button?: boolean
  /** Whether a book that is only a text has a small mark (`useMarksTexts()`). */
  marks?: boolean
}) {
  const { words, kind, now, part, link, said } = useBookFacts(book, tab, about)
  const height = coverHeight(width, coverKind(book))
  const over = Math.max(0, room - height)
  const plays = button && now !== undefined
  return (
    <View style={{ width, paddingTop: over }}>
      <BookTileLink {...link}>
        <PressableScale {...said} style={{ width }}>
          <BookCover book={book} width={width} />
          <View
            style={{
              paddingTop: SPACE.underCover,
              minHeight: underCover(PixelRatio.getFontScale(), button),
            }}
          >
            <BookWords
              title={book.title}
              // Beside a button there is room for how far one is, and not for an author's name.
              words={plays && part === null && !words.sign ? NO_WORDS : words}
              marked={marks && !button && kind === "Ebook"}
              button={button ? plays : undefined}
              tone={tone}
            />
          </View>
        </PressableScale>
      </BookTileLink>
      {button && now ? (
        <CarryOnButton
          book={book}
          way={now}
          part={part}
          under={over + height}
        />
      ) : null}
    </View>
  )
}
