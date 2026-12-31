// LOFI-FORK: the bookcase while one looks for a book (see docs/PLAN.md BS5, FORK.md).
import { describe, expect, it } from "vitest"

import { EMPTY_BOOKCASE, arrangeBookcase } from "./bookcase"
import { shelvesFoundFirst } from "./searchedShelves"

describe("shelvesFoundFirst", () => {
  it("puts the shelves that hold what was found over the others", () => {
    const found = { uuid: "a", createdAt: "", status: { name: "Read" } }
    const saved = {
      ...EMPTY_BOOKCASE,
      own: [
        { id: "own-1", name: "Beach" },
        { id: "own-2", name: "Loans" },
      ],
      places: { b: "own-2" },
    }
    const other = { uuid: "b", createdAt: "", status: { name: "Reading" } }
    const shelves = arrangeBookcase([found, other], saved)
    // An ornament alone finds nothing: To Read has the globe.
    expect(shelvesFoundFirst(shelves).map(({ id }) => id)).toEqual([
      "read",
      "own-2",
      "reading",
      "to-read",
      "own-1",
    ])
  })
})
