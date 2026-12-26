// LOFI-FORK: the button that carries on with a book (see docs/POLISH-DESIGN.md, FORK.md).
import { PlayCircle } from "@/apple-look/PlayCircle"
import { type BookWithRelations } from "@/database/books"
import { timedPress } from "@/modules/podcasts/routes"
import { tap } from "@/podcasts/haptics"

import { type Way } from "./carryOn"
import { useCarryOn } from "./useCarryOn"

/** Goes on with the book the way it was left. `under` is for a tile, as in `PlayCircle`. */
export function CarryOnButton({
  book,
  way,
  part,
  under,
}: {
  book: BookWithRelations
  way: Way
  /** How far one is, 0 to 1. */
  part: number | null
  under?: number
}) {
  const carryOn = useCarryOn()
  const listens = way.way === "listen"
  return (
    <PlayCircle
      glyph={listens ? "play" : "book"}
      part={part}
      {...(under === undefined ? {} : { under })}
      label={`${listens ? "Listen to" : "Read"} ${book.title}`}
      onPress={timedPress(() => {
        tap()
        carryOn(book, way)
      })}
    />
  )
}
