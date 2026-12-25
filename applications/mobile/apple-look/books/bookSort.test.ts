// LOFI-FORK: the orders in which Books' Library shows all books (see FORK.md).
import { describe, expect, it } from "vitest"

import { type BookSort, sortBooks } from "./bookSort"

type Book = Parameters<typeof sortBooks>[0][number]

const book = (
  title: string,
  author?: { name: string; fileAs?: string },
  createdAt = "2026-01-01",
) => ({ title, createdAt, authors: author ? [author] : [] }) as unknown as Book

const titles = (books: Book[], sort: BookSort) =>
  sortBooks(books, sort).map(({ title }) => title)

describe("sortBooks", () => {
  it("leaves the article out of a title", () => {
    const books = [
      book("The Salt Road"),
      book("Tin"),
      book("A Quiet House"),
      book("the Allotment Wars"),
      book("Thessaly"),
    ]
    expect(titles(books, "title")).toEqual([
      "the Allotment Wars",
      "A Quiet House",
      "The Salt Road",
      "Thessaly",
      "Tin",
    ])
  })

  it("keeps a title that is only an article, and counts numbers as numbers", () => {
    expect(
      titles([book("Book 10"), book("A"), book("Book 9")], "title"),
    ).toEqual(["A", "Book 9", "Book 10"])
  })

  it("goes by an author's last name, then by title, and ends with no author", () => {
    const books = [
      book("Anonymous"),
      book("Tin", { name: "Colum Reyes" }),
      book("Salt", { name: "Mara Ellison", fileAs: "Ellison, Mara" }),
      book("Ash", { name: "Mara Ellison", fileAs: "Ellison, Mara" }),
    ]
    expect(titles(books, "author")).toEqual(["Ash", "Salt", "Tin", "Anonymous"])
  })

  it("puts the newest first by date", () => {
    const books = [
      book("Old", undefined, "2025-03-01T10:00:00.000Z"),
      book("New", undefined, "2026-12-24T10:00:00.000Z"),
      book("Middle", undefined, "2026-02-01T10:00:00.000Z"),
    ]
    expect(titles(books, "added")).toEqual(["New", "Middle", "Old"])
  })

  it("leaves the list it was given as it is", () => {
    const books = [book("B"), book("A")]
    sortBooks(books, "title")
    expect(books.map(({ title }) => title)).toEqual(["B", "A"])
  })
})
