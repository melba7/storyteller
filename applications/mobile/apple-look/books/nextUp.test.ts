// LOFI-FORK: the book that comes next in each series (see FORK.md).
import { describe, expect, it } from "vitest"

import { nextUp } from "./nextUp"

type Book = Parameters<typeof nextUp>[0][number]

/** `at` is the book's number in the series `of`. */
const book = (uuid: string, name: string, at: number | null, of = "river") =>
  ({
    uuid,
    status: { name },
    series: [{ uuid: of, name: of, position: at }],
  }) as unknown as Book

const names = (books: Book[]) => nextUp(books).map(({ uuid }) => uuid)

describe("nextUp", () => {
  it("names the next book of a series and not its last one", () => {
    expect(
      names([
        book("three", "To read", 3),
        book("two and a half", "To read", 2.5),
        book("one", "Read", 1),
        book("two", "To read", 2),
      ]),
    ).toEqual(["two"])
  })

  it("goes on after the book that is being read", () => {
    expect(
      names([
        book("one", "Read", 1),
        book("two", "Reading", 2),
        book("three", "To read", 3),
      ]),
    ).toEqual(["three"])
  })

  it("says nothing about a series that is not begun or has been read to its end", () => {
    expect(
      names([book("one", "To read", 1), book("two", "To read", 2)]),
    ).toEqual([])
    expect(names([book("one", "To read", 1), book("two", "Read", 2)])).toEqual(
      [],
    )
  })

  it("leaves out a book whose number is not known", () => {
    expect(
      names([book("one", "Read", 1), book("extra", "To read", null)]),
    ).toEqual([])
  })

  it("has one book for each series", () => {
    expect(
      names([
        book("river one", "Read", 1),
        book("river two", "To read", 2),
        book("mill one", "Read", 1, "mill"),
        book("mill two", "To read", 2, "mill"),
      ]),
    ).toEqual(["river two", "mill two"])
  })
})
