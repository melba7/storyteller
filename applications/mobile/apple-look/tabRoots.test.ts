// LOFI-FORK: the first page of each tab, one for each half (see FORK.md).
import { describe, expect, it } from "vitest"

import { openedHalf, rootsFor } from "./tabRoots"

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

  it("gives a new first page one name, however often the stack asks for it", () => {
    // Home asked twice as it came to the front, and drew the page of Books twice.
    const stack = { key: "stack:0-0-1", index: 0, routes: [index] }
    const asked = [rootsFor(stack, "books"), rootsFor(stack, "books")]
    expect(asked[0]?.routes[0]?.key).toMatch(/^books:/)
    expect(asked[1]).toEqual(asked[0])
    const other = { ...stack, key: "stack:0-0-2" }
    expect(rootsFor(other, "books")?.routes[0]?.key).not.toBe(
      asked[0]?.routes[0]?.key,
    )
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

describe("openedHalf", () => {
  it("is the half of a page that was opened over the other one", () => {
    expect(openedHalf({ index: 1, routes: [index, book] }, "podcasts")).toBe(
      "books",
    )
    expect(
      openedHalf({ index: 2, routes: [books, book, show, index] }, "books"),
    ).toBe("podcasts")
  })

  it("is nothing for a page of the half that is shown, and for the first pages", () => {
    expect(
      openedHalf({ index: 1, routes: [index, show] }, "podcasts"),
    ).toBeNull()
    expect(
      openedHalf({ index: 0, routes: [index, books] }, "podcasts"),
    ).toBeNull()
    expect(
      openedHalf({ index: 1, routes: [index, books] }, "podcasts"),
    ).toBeNull()
  })

  it("does not turn the switch back while its tabs still have the pages of before", () => {
    // Books was just chosen with a show open: the show is closed, it does not bring Podcasts back.
    expect(openedHalf({ index: 1, routes: [index, show] }, "books")).toBeNull()
  })
})
