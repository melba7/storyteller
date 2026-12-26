// LOFI-FORK: what Books' Search finds (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { searchLibrary } from "./bookSearch"

// The addresses pull in the router, which cannot load outside the app.
vi.mock("@/apple-look/bookRoutes", () => ({}))

type Book = Parameters<typeof searchLibrary>[0][number]

const named = (name: string) => ({ uuid: name, name })

const book = (title: string, more: Record<string, string[]> = {}) =>
  ({
    uuid: title,
    title,
    subtitle: null,
    ...Object.fromEntries(
      ["authors", "narrators", "series", "collections", "tags"].map((field) => [
        field,
        (more[field] ?? []).map(named),
      ]),
    ),
  }) as unknown as Book

const BOOKS = [
  book("The Salt Road", {
    authors: ["Mara Ellison"],
    narrators: ["Theo Grant"],
    series: ["The Tidewater Cycle"],
    tags: ["Fantasy", "Sea"],
  }),
  book("Tidewater", { authors: ["José Reyes"], tags: ["Fantasy"] }),
  book("Orchard Hours", { authors: ["Mara Ellison"] }),
]

const titles = (query: string) =>
  searchLibrary(BOOKS, query).books.map(({ title }) => title)

describe("searchLibrary", () => {
  it("finds names with signs in them however they are typed", () => {
    const books = [
      book("Ender’s Game", { authors: ["Orson Scott Card"] }),
      book("The Handmaid's Tale", { authors: ["Margaret Atwood"] }),
      book("The Hobbit", { authors: ["J.R.R. Tolkien"] }),
      book("The Two Towers", { authors: ["J. R. R. Tolkien"] }),
      book("Spider-Man", { authors: ["Stan Lee"] }),
    ]
    const find = (query: string) =>
      searchLibrary(books, query).books.map(({ title }) => title)
    expect(find("enders game")).toEqual(["Ender’s Game"])
    expect(find("ender's")).toEqual(["Ender’s Game"])
    expect(find("handmaids")).toEqual(["The Handmaid's Tale"])
    expect(find("jrr tolkien")).toEqual(["The Hobbit", "The Two Towers"])
    expect(find("j.r.r. tolkien")).toEqual(["The Hobbit", "The Two Towers"])
    expect(find("spiderman")).toEqual(["Spider-Man"])
    expect(find("spider man")).toEqual(["Spider-Man"])
    expect(searchLibrary(books, "jrr").groups.map(({ name }) => name)).toEqual([
      "J.R.R. Tolkien",
      "J. R. R. Tolkien",
    ])
  })

  it("finds nothing for nothing", () => {
    expect(searchLibrary(BOOKS, "  ")).toEqual({ books: [], groups: [] })
    expect(searchLibrary(BOOKS, "!?")).toEqual({ books: [], groups: [] })
  })

  it("finds words in different places of one book", () => {
    expect(titles("ellison salt")).toEqual(["The Salt Road"])
    expect(titles("ellison tin")).toEqual([])
  })

  it("puts a title before a series and a tag", () => {
    expect(titles("tidewater")).toEqual(["Tidewater", "The Salt Road"])
  })

  it("finds the beginning of a word, and a name without its accent", () => {
    expect(titles("orch")).toEqual(["Orchard Hours"])
    expect(titles("jose")).toEqual(["Tidewater"])
  })

  it("names the people, series and tags that fit, with how many books they have", () => {
    expect(searchLibrary(BOOKS, "mara").groups).toEqual([
      { group: "author", uuid: "Mara Ellison", name: "Mara Ellison", count: 2 },
    ])
    expect(searchLibrary(BOOKS, "fan").groups).toEqual([
      { group: "tag", uuid: "Fantasy", name: "Fantasy", count: 2 },
    ])
    expect(
      searchLibrary(BOOKS, "t").groups.map(({ group, name }) => [group, name]),
    ).toEqual([
      ["narrator", "Theo Grant"],
      ["series", "The Tidewater Cycle"],
    ])
  })
})
