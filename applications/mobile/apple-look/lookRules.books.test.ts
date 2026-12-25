// LOFI-FORK: how the Books grids and Search look when there is nothing to show (see FORK.md
// and docs/MODERN-LOOK-2-DESIGN.md, N7).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, filesWith, imported } from "./lookRules"

const GRID = SCREENS.get(join("apple-look", "books", "BooksGrid.tsx")) ?? ""
/** The page around it, which says what stands there without books. */
const PAGE = SCREENS.get(join("components", "BookGrid.tsx")) ?? ""
const SEARCH = SCREENS.get(join("apple-look", "books", "BooksSearch.tsx")) ?? ""

describe("Books lists", () => {
  it("shows an empty grid as an icon, a title and a line under it", () => {
    expect(imported(GRID, "@/podcasts/EmptyState")).toEqual(["EmptyState"])
    expect(GRID).toContain("<EmptyState {...empty} />")
    expect(GRID).toMatch(/books\.length === 0 \? \(\s*nothing/)
    for (const part of [/\bicon:/, /\btitle:/, /\bbody:/]) {
      expect(PAGE).toMatch(part)
    }
  })

  it("asks for the books again only when it is told to", () => {
    // A query's hook that appears after a failure asks at once: the page would go round and round.
    const unread = GRID.slice(
      GRID.indexOf("export function BooksUnread"),
      GRID.indexOf("export function PullProblem"),
    )
    expect(unread).toContain("Your Books Couldn't Be Read")
    expect(unread).not.toMatch(/\buse\w+Query\(/)
  })

  it("keeps the count line for real counts", () => {
    expect(GRID).not.toContain("emptyText")
    expect(GRID).toMatch(/reading \? "\\u00a0" : countLine\(books, about\)/)
  })

  it("says what to do in Search before anything is typed", () => {
    expect(SEARCH).toContain('title="Search Your Books"')
    expect(SEARCH).toContain('title="No Books Found"')
    expect(SEARCH).toMatch(/term\.trim\(\)/)
  })
})

describe("Pages with two halves", () => {
  it("leaves the rooms of the halves to Halves", () => {
    // On the open phone the page around the halves knows the whole window. Handed to what stands in
    // the right half, that room put the words of a book's page under its cover.
    expect(filesWith(/<Halves\b/, /<PaneFrame\b/)).toEqual([])
  })
})
