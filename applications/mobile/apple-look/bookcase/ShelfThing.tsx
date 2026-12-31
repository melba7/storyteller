// LOFI-FORK: one book or ornament on a shelf of the bookcase (see docs/PLAN.md BS2, FORK.md).
import { memo } from "react"
import Animated, { LinearTransition } from "react-native-reanimated"

import { type BookWithRelations } from "@/database/books"

import { DragItem, type MoveTo } from "./DragItem"
import { Ornament, StandingBook, standingHeight } from "./Standing"
import { type OrnamentKind } from "./bookcase"
import { type Carry } from "./dragGesture"
import { OVER_BOOKS, PLANK, type ShelfSizes } from "./shelfRows"

/** Things slide to their new places in this time while one is carried and when it is let go. */
const SLIDE = LinearTransition.duration(180)

/**
 * Drawn anew only when something of its own changes, so all it is given stays the same object while
 * the page scrolls and while a finger carries something past.
 */
export const ShelfThing = memo(function ShelfThing({
  id,
  thing,
  row,
  x,
  carried,
  slides,
  sizes,
  carry,
  moveTo,
  onMoveTo,
}: {
  id: string
  thing: BookWithRelations | OrnamentKind
  row: number
  x: number
  /** The finger has it: it stays here unseen, because the touch is still on it. */
  carried: boolean
  /** Whether it slides to a new place. When the phone is opened everything is there at once. */
  slides: boolean
  sizes: ShelfSizes
  carry: Carry
  moveTo: readonly MoveTo[]
  onMoveTo: (id: string, shelf: string) => void
}) {
  const isBook = typeof thing !== "string"
  const plank = (row + 1) * sizes.row - PLANK - OVER_BOOKS
  return (
    <Animated.View
      {...(slides ? { layout: SLIDE } : null)}
      style={{
        position: "absolute",
        left: x,
        top: plank - standingHeight(thing, sizes),
        opacity: carried ? 0 : 1,
      }}
    >
      <DragItem
        id={id}
        carry={carry}
        opens={isBook}
        label={
          isBook
            ? thing.title
            : `${thing[0]?.toUpperCase()}${thing.slice(1)}, an ornament`
        }
        moveTo={moveTo}
        onMoveTo={onMoveTo}
      >
        <Standing thing={thing} sizes={sizes} />
      </DragItem>
    </Animated.View>
  )
})

/** A book or an ornament, as it stands on the plank and as the finger carries it. */
export function Standing({
  thing,
  sizes,
}: {
  thing: BookWithRelations | OrnamentKind
  sizes: ShelfSizes
}) {
  return typeof thing === "string" ? (
    <Ornament kind={thing} height={standingHeight(thing, sizes)} />
  ) : (
    <StandingBook book={thing} cover={sizes.cover} />
  )
}
