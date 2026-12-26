// LOFI-FORK: what Mo is in the middle of, on top of Books' Home (see docs/POLISH-DESIGN.md,
// FORK.md).
import { View } from "react-native"

import { type BookWithRelations } from "@/database/books"
import { Arrive } from "@/podcasts/Arrive"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { BigCard } from "./books/BigCard"
import { useCardCover } from "./books/useCardCover"
import { continueCard } from "./continueCard"

/**
 * The Continue card, as wide as the page or as the half of the open phone that it stands in. Nothing
 * without a book that is begun and on the phone.
 */
export function ContinueCard({
  books,
  tile,
}: {
  /** All the books there are. */
  books: readonly BookWithRelations[]
  /** `useCardCover()` of the page, for a card in one half of it, which knows only its own room. */
  tile?: number
}) {
  const { left, right, width } = usePageFrame()
  const own = useCardCover()
  const picked = continueCard(books)
  if (!picked) return null
  return (
    <View style={{ paddingLeft: left, paddingRight: right }}>
      <Arrive key={picked.book.uuid}>
        <BigCard {...picked} room={width} tile={tile ?? own} />
      </Arrive>
    </View>
  )
}
