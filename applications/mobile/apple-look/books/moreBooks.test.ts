// LOFI-FORK: what else there is, at the end of a book's page (see FORK.md).
import { describe, expect, it } from "vitest"

import { moreBooks } from "./moreBooks"

type Book = Parameters<typeof moreBooks>[0]

const ADA = { uuid: "ada", name: "Ada North" }
const LU = { uuid: "lu", name: "Lu Best" }

/** `at` is its number in the series "Tides". */
const book = (uuid: string, authors: object[], at?: number | null) =>
  ({
    uuid,
    authors,
    series:
      at === undefined ? [] : [{ uuid: "tides", name: "Tides", position: at }],
  }) as unknown as Book

const one = book("one", [ADA], 1)
const two = book("two", [ADA], 2)
const three = book("three", [ADA, LU], 3)
const alone = book("alone", [ADA])
const other = book("other", [LU])

const shelves = (of: Book, library: Book[]) =>
  moreBooks(of, library).map(({ title, books }) => [
    title,
    books.map(({ uuid }) => uuid),
  ])

describe("moreBooks", () => {
  it("has the rest of the series in its order, and then what else its author wrote", () => {
    expect(shelves(two, [three, alone, other, two, one])).toEqual([
      ["More in Tides", ["one", "three"]],
      ["More by Ada North", ["alone"]],
    ])
  })

  it("shows no book twice, so an author of one series has no shelf of their own", () => {
    expect(shelves(one, [one, two, three])).toEqual([
      ["More in Tides", ["two", "three"]],
    ])
  })

  it("says nothing about a book that stands by itself", () => {
    expect(shelves(other, [other, one, alone])).toEqual([])
    expect(shelves(book("nobody", []), [one, other])).toEqual([])
  })

  it("leads to the pages of the series and of the author", () => {
    expect(moreBooks(two, [one, two, alone]).map(({ about }) => about)).toEqual(
      [
        { group: "series", uuid: "tides" },
        { group: "author", uuid: "ada" },
      ],
    )
  })
})
