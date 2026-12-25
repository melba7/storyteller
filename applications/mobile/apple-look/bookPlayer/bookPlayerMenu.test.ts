// LOFI-FORK: tests for the "…" menu of the Books player (see FORK.md).
import { describe, expect, it } from "vitest"

import { type MenuAction } from "@/components/ui/menu.types"

import { type BookMenuFacts, bookPlayerMenu } from "./bookPlayerMenu"

const ADA = { uuid: "ada", name: "Ada Winterbourne" }
const FACTS: BookMenuFacts = {
  narrators: ["Theo Lantern"],
  authors: [ADA],
  hasText: true,
  marked: false,
}

const done: string[] = []
const does = {
  bookmark: () => void done.push("bookmark"),
  open: (page: string) => void done.push(page),
  goToBook: () => void done.push("book"),
  goToAuthor: (uuid: string) => void done.push(uuid),
}
const menu = (facts: Partial<BookMenuFacts> = {}) =>
  bookPlayerMenu({ ...FACTS, ...facts }, does)
const titles = (actions: readonly MenuAction[]): string[] =>
  actions.flatMap(({ title, subactions, displayInline }) =>
    displayInline ? titles(subactions ?? []) : [title],
  )

describe("the menu of the Books player", () => {
  it("holds all that has no button of its own", () => {
    expect(titles(menu())).toEqual([
      "Add Bookmark",
      "Bookmarks",
      "Highlights",
      "Search in Book",
      "Previously",
      "Go to Book",
      "Go to Author",
    ])
    expect(menu()[0]!.title).toBe("Read by Theo Lantern")
  })

  it("leaves out what needs text for a book that is only heard", () => {
    expect(titles(menu({ hasText: false }))).toEqual([
      "Add Bookmark",
      "Bookmarks",
      "Go to Book",
      "Go to Author",
    ])
  })

  it("takes a bookmark away where one stands", () => {
    expect(titles(menu({ marked: true }))[0]).toBe("Remove Bookmark")
  })

  it("asks which author when there are several", () => {
    const authors = [ADA, { uuid: "ben", name: "Ben Marlow" }]
    const places = menu({ authors }).at(-1)!.subactions!
    expect(places[1]!.subactions!.map(({ title }) => title)).toEqual([
      "Ada Winterbourne",
      "Ben Marlow",
    ])
    places[1]!.subactions![1]!.onPress!()
    expect(done.at(-1)).toBe("ben")
    expect(titles(menu({ authors: [] })).at(-1)).toBe("Go to Book")
  })
})
