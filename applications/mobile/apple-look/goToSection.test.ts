// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { rememberTabFrom, resetLastTab } from "@/modules/podcasts/lastTab"

import { bookHref } from "./bookRoutes"
import {
  firstPage,
  goToSection,
  leaveForBook,
  leaveForLibrary,
  toTheTabs,
} from "./goToSection"
import { sectionNow, showSection } from "./section"

const router = () => ({ navigate: vi.fn(), dismissTo: vi.fn() })
const tab = (name: string, ...rest: string[]) => [
  "(root)",
  "podcasts",
  "(tabs)",
  name,
  ...rest,
]

const HOME = "/podcasts/(tabs)/(home)"
const LIBRARY = "/podcasts/(tabs)/(library)"

beforeEach(() => {
  resetLastTab()
  showSection("podcasts")
})

describe("firstPage", () => {
  it("is one of two in every tab", () => {
    expect(firstPage(tab("(library)", "saved"), "podcasts")).toBe(LIBRARY)
    expect(firstPage(tab("(library)", "books"), "books")).toBe(
      `${LIBRARY}/books`,
    )
  })
})

describe("goToSection", () => {
  it("shows the other half in place, without a move of the router", () => {
    const moves = router()
    goToSection(moves, tab("(home)"), "books")
    expect(sectionNow()).toBe("books")
    goToSection(moves, tab("(home)", "books"), "podcasts")
    expect(sectionNow()).toBe("podcasts")
    expect(moves.dismissTo).not.toHaveBeenCalled()
  })

  it("does nothing in the half one is in", () => {
    const moves = router()
    goToSection(moves, tab("(home)"), "podcasts")
    showSection("books")
    goToSection(moves, tab("(home)", "books"), "books")
    expect(moves.dismissTo).not.toHaveBeenCalled()
  })

  it("leads from a list beside the switch back to the tab's first page", () => {
    const moves = router()
    goToSection(moves, tab("(library)", "saved"), "podcasts")
    expect(moves.dismissTo).toHaveBeenCalledExactlyOnceWith(LIBRARY)
    showSection("books")
    goToSection(moves, tab("(library)", "shelf", "[type]"), "books")
    expect(moves.dismissTo).toHaveBeenLastCalledWith(`${LIBRARY}/books`)
  })
})

describe("toTheTabs", () => {
  it("goes down to the tab one was in", () => {
    const moves = router()
    toTheTabs(moves, "books")
    expect(sectionNow()).toBe("books")
    expect(moves.dismissTo).toHaveBeenLastCalledWith(`${HOME}/books`)
    rememberTabFrom(tab("(library)"))
    toTheTabs(moves, "podcasts")
    expect(sectionNow()).toBe("podcasts")
    expect(moves.dismissTo).toHaveBeenLastCalledWith(LIBRARY)
  })
})

describe("leaveForBook", () => {
  it("leaves the reader and goes on to the book's page in the tab one was in", () => {
    const moves = router()
    rememberTabFrom(tab("(library)"))
    leaveForBook(moves, "7")
    expect(sectionNow()).toBe("books")
    expect(moves.dismissTo).toHaveBeenCalledExactlyOnceWith(
      bookHref(tab("(library)"), "7"),
    )
    expect(moves.navigate).not.toHaveBeenCalled()
  })
})

describe("leaveForLibrary", () => {
  it("leads from a book that is gone to Books' Home, whichever tab one was in", () => {
    const moves = router()
    rememberTabFrom(tab("(search)"))
    leaveForLibrary(moves)
    expect(sectionNow()).toBe("books")
    expect(moves.dismissTo).toHaveBeenCalledExactlyOnceWith(`${HOME}/books`)
  })
})

describe("toTheTabs", () => {
  it("shows Books in Home, its only tab, whichever tab one was in", () => {
    const moves = router()
    rememberTabFrom(tab("(new)"))
    toTheTabs(moves, "books")
    expect(moves.dismissTo).toHaveBeenCalledExactlyOnceWith(`${HOME}/books`)
  })
})
