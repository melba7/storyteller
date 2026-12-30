// LOFI-FORK: the bookcase on Books' Home (see docs/PLAN.md BS1, FORK.md).
import { describe, expect, it } from "vitest"

import {
  type BookcaseBook,
  EMPTY_BOOKCASE,
  addShelf,
  arrangeBookcase,
  moveOnBookcase,
  readBookcase,
  removeShelf,
  renameShelf,
} from "./bookcase"

const book = (
  uuid: string,
  status: string | null,
  createdAt = "2026-01-01",
  at = 0,
): BookcaseBook => ({
  uuid,
  createdAt,
  status: status ? { name: status } : null,
  position: { timestamp: at },
})

const ids = (shelf: { items: { id: string }[] } | undefined) =>
  shelf?.items.map(({ id }) => id)

const NO_ORNAMENTS = { ...EMPTY_BOOKCASE, ornaments: [] }

describe("arrangeBookcase", () => {
  it("puts each book on the shelf of its status, Reading, To Read, Read first", () => {
    const shelves = arrangeBookcase(
      [book("a", "Read"), book("b", "Reading"), book("c", "To read")],
      NO_ORNAMENTS,
    )
    expect(shelves.map(({ id }) => id)).toEqual(["reading", "to-read", "read"])
    expect(shelves.map(ids)).toEqual([["b"], ["c"], ["a"]])
  })

  it("puts a book without a status, or with another one, under To Read", () => {
    const shelves = arrangeBookcase(
      [book("a", null), book("b", "Paused")],
      NO_ORNAMENTS,
    )
    expect(ids(shelves[1])).toEqual(["a", "b"])
  })

  it("keeps the saved order and adds new books after it in the usual order", () => {
    const shelves = arrangeBookcase(
      [
        book("old", "Read", "2026-01-01", 1),
        book("new", "Read", "2026-01-01", 9),
        book("mid", "Read", "2026-01-01", 5),
      ],
      { ...NO_ORNAMENTS, order: { read: ["mid", "gone"] } },
    )
    expect(ids(shelves[2])).toEqual(["mid", "new", "old"])
  })

  it("stands a book on Mo's own shelf, and ornaments where they were put", () => {
    const shelves = arrangeBookcase([book("a", "Read"), book("b", "Read")], {
      own: [{ id: "fav", name: "Favourites" }],
      places: { a: "fav" },
      order: { fav: ["plant", "a"] },
      ornaments: [{ id: "plant", kind: "plant", shelf: "fav" }],
    })
    expect(shelves.map(({ title }) => title)).toEqual([
      "Reading",
      "To Read",
      "Read",
      "Favourites",
    ])
    expect(ids(shelves[3])).toEqual(["plant", "a"])
    expect(ids(shelves[2])).toEqual(["b"])
  })

  it("follows a status that was just chosen before the library knows it", () => {
    const shelves = arrangeBookcase([book("a", "To read")], NO_ORNAMENTS, {
      a: "Read",
    })
    expect(ids(shelves[2])).toEqual(["a"])
  })
})

describe("moveOnBookcase", () => {
  const books = [book("a", "Reading"), book("b", "Read"), book("c", "Read")]

  it("orders a book within its shelf without changing its status", () => {
    const { saved, status } = moveOnBookcase(
      NO_ORNAMENTS,
      books,
      "c",
      "read",
      0,
    )
    expect(status).toBeUndefined()
    expect(ids(arrangeBookcase(books, saved)[2])).toEqual(["c", "b"])
  })

  it("gives a book the status of the shelf it is put on", () => {
    const { saved, status } = moveOnBookcase(
      NO_ORNAMENTS,
      books,
      "a",
      "read",
      1,
    )
    expect(status).toEqual({ book: "a", name: "Read" })
    const shelves = arrangeBookcase(books, saved, { a: "Read" })
    expect(ids(shelves[2])).toEqual(["b", "a", "c"])
    expect(ids(shelves[0])).toEqual([])
  })

  it("keeps the status on Mo's own shelf, and gives it again when the book goes back", () => {
    const withFav = addShelf(NO_ORNAMENTS, "Favourites", "fav")
    const there = moveOnBookcase(withFav, books, "a", "fav", 0)
    expect(there.status).toBeUndefined()
    expect(ids(arrangeBookcase(books, there.saved)[3])).toEqual(["a"])
    const back = moveOnBookcase(there.saved, books, "a", "read", 0)
    expect(back.status).toEqual({ book: "a", name: "Read" })
    expect(back.saved.places).toEqual({})
  })

  it("does not set a status a book has already when it leaves Mo's shelf", () => {
    const withFav = addShelf(NO_ORNAMENTS, "Favourites", "fav")
    const there = moveOnBookcase(withFav, books, "b", "fav", 0)
    expect(moveOnBookcase(there.saved, books, "b", "read", 0).status).toBe(
      undefined,
    )
  })

  it("moves an ornament to any shelf", () => {
    const start = {
      ...EMPTY_BOOKCASE,
      ornaments: [{ id: "globe", kind: "globe" as const, shelf: "reading" }],
    }
    const { saved, status } = moveOnBookcase(start, books, "globe", "read", 1)
    expect(status).toBeUndefined()
    expect(ids(arrangeBookcase(books, saved)[2])).toEqual(["b", "globe", "c"])
    expect(ids(arrangeBookcase(books, saved)[0])).toEqual(["a"])
  })

  it("ignores something that is not on the bookcase or a shelf that is gone", () => {
    expect(moveOnBookcase(NO_ORNAMENTS, books, "zz", "read", 0).saved).toBe(
      NO_ORNAMENTS,
    )
    expect(moveOnBookcase(NO_ORNAMENTS, books, "a", "gone", 0).saved).toBe(
      NO_ORNAMENTS,
    )
  })
})

describe("own shelves", () => {
  it("renames a shelf, and puts its books back when it is removed", () => {
    let saved = addShelf(NO_ORNAMENTS, "Holiday", "h")
    saved = renameShelf(saved, "h", "  Beach  ")
    expect(saved.own).toEqual([{ id: "h", name: "Beach" }])
    saved = moveOnBookcase(saved, [book("a", "Read")], "a", "h", 0).saved
    saved = {
      ...saved,
      ornaments: [{ id: "plant", kind: "plant", shelf: "h" }],
    }
    saved = removeShelf(saved, "h")
    expect(saved.own).toEqual([])
    expect(saved.places).toEqual({})
    expect(saved.ornaments).toEqual([
      { id: "plant", kind: "plant", shelf: "reading" },
    ])
  })

  it("keeps an empty name from renaming a shelf", () => {
    const saved = addShelf(NO_ORNAMENTS, "Holiday", "h")
    expect(renameShelf(saved, "h", "  ")).toBe(saved)
  })
})

describe("readBookcase", () => {
  it("starts with ornaments on the shelves when nothing was kept", () => {
    expect(readBookcase(null)).toEqual(EMPTY_BOOKCASE)
    expect(EMPTY_BOOKCASE.ornaments.length).toBeGreaterThan(0)
  })

  it("reads back what was kept", () => {
    const saved = addShelf(EMPTY_BOOKCASE, "Favourites", "fav")
    expect(readBookcase(JSON.stringify(saved))).toEqual(saved)
  })

  it("drops what is broken or of the wrong kind", () => {
    expect(readBookcase("{not json")).toEqual(EMPTY_BOOKCASE)
    expect(
      readBookcase(
        JSON.stringify({
          own: [
            { id: 3, name: "x" },
            { id: "ok", name: "Ok" },
          ],
          places: { a: "ok", b: 4 },
          order: { read: ["a", 2], bad: "x" },
          ornaments: [{ id: "o", kind: "dragon", shelf: "read" }],
        }),
      ),
    ).toEqual({
      own: [{ id: "ok", name: "Ok" }],
      places: { a: "ok" },
      order: { read: ["a"] },
      ornaments: [],
    })
  })
})

describe("readBookcase's own shelves", () => {
  it("keeps one shelf for an id and none with a status shelf's id", () => {
    expect(
      readBookcase(
        JSON.stringify({
          own: [
            { id: "a", name: "One" },
            { id: "a", name: "Two" },
            { id: "read", name: "Mine" },
          ],
        }),
      ).own,
    ).toEqual([{ id: "a", name: "One" }])
  })
})
