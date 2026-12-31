// LOFI-FORK: what stands on a shelf while something is carried over it (see docs/PLAN.md BS3,
// FORK.md).
import { describe, expect, it } from "vitest"

import { type BookcaseItem } from "./bookcase"
import { PLANK_INSIDE, itemWidth } from "./shelfRows"
import { showShelf } from "./shownItems"

const book = (id: string): BookcaseItem<string> => ({
  id,
  type: "book",
  book: id,
})
const five = { id: "reading", items: ["a", "b", "c", "d", "e"].map(book) }
const COVER = 60
const WIDE = 300
const width = itemWidth({ type: "book" }, COVER)
const seen = (shelf: ReturnType<typeof showShelf<string>>) =>
  shelf.things.map(
    ({ item, row, x, carried }) =>
      `${item.id} ${row}:${x}${carried ? " held" : ""}`,
  )
const at = (place: number) => PLANK_INSIDE + place * (width + 6)

describe("showShelf", () => {
  it("fills the rows from the left", () => {
    const shelf = showShelf(five, COVER, WIDE, null, null)
    expect(seen(shelf)).toEqual([
      `a 0:${at(0)}`,
      `b 0:${at(1)}`,
      `c 0:${at(2)}`,
      `d 0:${at(3)}`,
      `e 1:${at(0)}`,
    ])
    expect(shelf.rows).toBe(2)
  })

  it("moves nothing when a thing is lifted: its room waits where it stood", () => {
    const lying = seen(showShelf(five, COVER, WIDE, null, null))
    const lifted = showShelf(
      five,
      COVER,
      WIDE,
      { id: "b", width },
      { shelf: "reading", index: 1 },
    )
    expect(lifted.rows).toBe(2)
    // In the same order too: a view moved among the others would lose its finger.
    expect(seen(lifted)).toEqual(
      lying.map((it) => (it.startsWith("b") ? `${it} held` : it)),
    )
  })

  it("closes up when the finger is over another shelf, which makes room", () => {
    const drag = { id: "b", width }
    const aim = { shelf: "read", index: 1 }
    const from = showShelf(five, COVER, WIDE, drag, aim)
    expect(from.rows).toBe(1)
    expect(seen(from)).toEqual([
      `a 0:${at(0)}`,
      `b 0:${at(1)} held`,
      `c 0:${at(1)}`,
      `d 0:${at(2)}`,
      `e 0:${at(3)}`,
    ])
    const to = showShelf(
      { id: "read", items: ["f", "g"].map(book) },
      COVER,
      WIDE,
      drag,
      aim,
    )
    expect(seen(to)).toEqual([`f 0:${at(0)}`, `g 0:${at(2)}`])
    // What the finger aims at does not know of the room that waits.
    expect(to.without.map(({ x }) => x)).toEqual([at(0), at(1)])
  })

  it("says when a shelf has nothing on it", () => {
    const none = { id: "read", items: [] }
    expect(showShelf(none, COVER, WIDE, null, null)).toMatchObject({
      rows: 1,
      empty: true,
    })
    const drag = { id: "b", width }
    const aim = { shelf: "read", index: 0 }
    expect(showShelf(none, COVER, WIDE, drag, aim).empty).toBe(false)
  })
})
