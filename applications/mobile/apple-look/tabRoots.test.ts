// LOFI-FORK: the first page of each tab, one for each half (see FORK.md).
import { describe, expect, it } from "vitest"

import { rootsFor } from "./tabRoots"

const route = (name: string) => ({ key: `${name}-key`, name })
const index = route("index")
const books = route("books")
const show = route("show/[id]")
const book = route("book/[uuid]")

describe("rootsFor", () => {
  it("leaves a tab alone that shows the right half", () => {
    expect(rootsFor({ index: 0, routes: [index] }, "podcasts")).toBeNull()
    expect(
      rootsFor({ index: 1, routes: [books, book, index] }, "books"),
    ).toBeNull()
  })

  it("makes the other half's first page when it is first shown, and keeps the one before", () => {
    expect(rootsFor({ index: 0, routes: [index] }, "books")).toEqual({
      index: 0,
      routes: [{ name: "books" }, index],
    })
  })

  it("goes back to the same first page, which has kept its place", () => {
    expect(rootsFor({ index: 0, routes: [books, index] }, "podcasts")).toEqual({
      index: 0,
      routes: [index, books],
    })
  })

  it("closes the pages of the half one leaves", () => {
    expect(rootsFor({ index: 1, routes: [index, show] }, "books")).toEqual({
      index: 0,
      routes: [{ name: "books" }, index],
    })
  })

  it("keeps a page of the half that comes", () => {
    // A link to a book, or "Go to Book" in the player, had opened it over Podcasts.
    expect(rootsFor({ index: 1, routes: [index, book] }, "books")).toEqual({
      index: 1,
      routes: [{ name: "books" }, book, index],
    })
  })

  it("puts a first page under a page that a link opened alone", () => {
    expect(rootsFor({ index: 0, routes: [book] }, "books")).toEqual({
      index: 1,
      routes: [{ name: "books" }, book],
    })
    expect(rootsFor({ index: 0, routes: [book] }, "podcasts")).toEqual({
      index: 1,
      routes: [{ name: "index" }, book],
    })
  })

  it("never leaves one first page on top of the other", () => {
    expect(
      rootsFor({ index: 2, routes: [index, show, books] }, "books"),
    ).toEqual({ index: 0, routes: [books, index] })
    expect(rootsFor({ index: 1, routes: [index, books] }, "podcasts")).toEqual({
      index: 0,
      routes: [index, books],
    })
  })

  it("closes what lies under a first page that a link opened once more", () => {
    const again = { key: "again", name: "index" }
    expect(
      rootsFor({ index: 2, routes: [index, show, again] }, "podcasts"),
    ).toEqual({ index: 0, routes: [index] })
    expect(
      rootsFor({ index: 3, routes: [index, show, again, book] }, "podcasts"),
    ).toEqual({ index: 1, routes: [index, book] })
  })
})
