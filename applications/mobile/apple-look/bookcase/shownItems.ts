// LOFI-FORK: what stands on a shelf while something is carried over it (see docs/PLAN.md BS3,
// FORK.md).
import { type BookcaseItem, type BookcaseShelf } from "./bookcase"
import { type Aim } from "./carrying"
import { type PlacedItem, itemWidth, placeOnRows, rowCount } from "./shelfRows"

export interface ShownItem<B> {
  item: BookcaseItem<B>
  /** What the finger holds stays where it was, unseen and without room: the touch is still on it. */
  carried: boolean
  row: number
  x: number
}

/** The things of a shelf with their places, and how many rows they fill. */
export interface ShownShelf<B> {
  things: ShownItem<B>[]
  rows: number
  /** Nothing stands on it, and nothing would if the finger let go now. */
  empty: boolean
  /** Where its things stand without the carried one, which is what the finger aims at. */
  without: PlacedItem[]
}

/** Lays out a shelf on planks `inner` wide, with the room that waits for what is carried. */
export function showShelf<B>(
  shelf: Pick<BookcaseShelf<B>, "id" | "items">,
  cover: number,
  inner: number,
  drag: { id: string; width: number } | null,
  aim: Aim | null,
): ShownShelf<B> {
  const widthOf = (item: BookcaseItem<B>) => itemWidth(item, cover)
  const rest = shelf.items.filter(({ id }) => id !== drag?.id).map(widthOf)
  const without = placeOnRows(rest, inner)
  const gap = drag && aim?.shelf === shelf.id ? aim.index : null
  const placed =
    gap === null
      ? without
      : placeOnRows(
          [...rest.slice(0, gap), drag?.width ?? 0, ...rest.slice(gap)],
          inner,
        )
  // In the shelf's order, whatever is lifted: a view that changes its place among the others is
  // taken off the screen for a moment, and the finger would lose it.
  let index = 0
  const things = shelf.items.map((item, stood): ShownItem<B> => {
    const carried = item.id === drag?.id
    const at = carried
      ? placeOnRows(shelf.items.map(widthOf), inner)[stood]
      : placed[gap !== null && index >= gap ? index + 1 : index]
    if (!carried) index++
    return { item, carried, row: at?.row ?? 0, x: at?.x ?? 0 }
  })
  return {
    things,
    rows: rowCount(placed),
    empty: placed.length === 0,
    without,
  }
}
