// LOFI-FORK: a book on a shelf or in a grid (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { BookTileLink } from "@/apple-look/BookTileLink"
import { SPACE } from "@/apple-look/look"
import { type Tone } from "@/apple-look/tone"
import { type BookWithRelations } from "@/database/books"
import { PressableScale } from "@/podcasts/PressableScale"

import { BookCover } from "./BookCover"
import { BookWords } from "./BookWords"
import { CarryOnButton } from "./CarryOnButton"
import { coverHeight, coverKind } from "./bookSizes"
import { type About } from "./tileWords"
import { useBookFacts } from "./useBookFacts"

/**
 * One cover, its title and one quiet line. A tap opens the book, and holding it opens its menu,
 * which goes on with the book first. `room` is as high as the highest cover of its row, so that all
 * covers stand on one line. `tab` comes from `useBookTab()`.
 */
export function BookTile({
  book,
  width,
  room,
  tab,
  about,
  tone,
  button = false,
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
   * A round button in the cover's corner goes on the way the book was left. Only Home's "Currently
   * Reading" has it, where that is what one does every day. Everywhere else a cover is only a cover.
   */
  button?: boolean
}) {
  const { words, sound, now, part, link, said } = useBookFacts(book, tab, about)
  const height = coverHeight(width, coverKind(book))
  const over = Math.max(0, room - height)
  return (
    <View style={{ width, paddingTop: over }}>
      <BookTileLink {...link}>
        <PressableScale {...said} style={{ width }}>
          <BookCover book={book} width={width} />
          <View style={{ paddingTop: SPACE.underCover }}>
            <BookWords
              title={book.title}
              words={words}
              sound={!button && sound !== null}
              tone={tone}
            />
          </View>
        </PressableScale>
      </BookTileLink>
      {button && now ? (
        <View
          pointerEvents="box-none"
          className="absolute left-0"
          style={{ top: over, width, height }}
        >
          <CarryOnButton book={book} way={now} part={part} />
        </View>
      ) : null}
    </View>
  )
}
