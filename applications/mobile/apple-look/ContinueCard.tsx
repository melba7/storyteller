// LOFI-FORK: what Mo is in the middle of, on top of Books' Home and New (see
// docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { type BookWithRelations } from "@/database/books"
import { Arrive } from "@/podcasts/Arrive"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BigCard } from "./books/BigCard"
import { BookRow } from "./books/BookRow"
import { cardHeight } from "./books/bookSizes"
import { useBookTab } from "./books/useBookTab"
import { useCardRoom } from "./books/useBookTiles"
import { begunBooks, continueCard } from "./continueCard"
import { WIDE_SIDE } from "./foldRules"

/** So many rows are as high as the card beside them, with covers of this width. */
const ROWS = 3
const ROW_COVER = 40

/**
 * The Continue card over the page's whole width. On the open phone it stands in the left half and
 * the other books that are begun stand beside it, unless there are none. Nothing without a book
 * that is begun and on the phone.
 */
export function ContinueCard({
  books,
}: {
  /** All the books there are. */
  books: readonly BookWithRelations[]
}) {
  const { left, right } = usePageFrame()
  const { room, half } = useCardRoom()
  const tab = useBookTab()
  const picked = continueCard(books)
  if (!picked) return null
  const others =
    half === null
      ? []
      : begunBooks(books)
          .filter(({ uuid }) => uuid !== picked.book.uuid)
          .slice(0, ROWS)
  const card = half !== null && others.length > 0 ? half : room
  return (
    <View
      className="flex-row"
      style={{ paddingLeft: left, paddingRight: right }}
    >
      <View style={{ width: card }}>
        <Arrive key={picked.book.uuid}>
          <BigCard {...picked} room={card} />
        </Arrive>
      </View>
      {others.length > 0 ? (
        <View
          className={others.length === ROWS ? "justify-between" : "gap-4"}
          style={{ marginLeft: 2 * WIDE_SIDE, minHeight: cardHeight(card) }}
        >
          {others.map((book) => (
            <BookRow
              key={book.uuid}
              book={book}
              width={room - card - 2 * WIDE_SIDE}
              cover={ROW_COVER}
              tab={tab}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}
