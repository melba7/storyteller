// LOFI-FORK: which half the tabs show, Books or Podcasts (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { halfOfTab, sectionNow, showSection } from "./section"

beforeEach(() => showSection("podcasts"))

describe("halfOfTab", () => {
  const touched = { section: "books", seenFirst: true } as const

  it("changes the tab one sees at once, and leaves a hidden one for its turn", () => {
    expect(halfOfTab(touched, true, "podcasts")).toBe("books")
    expect(halfOfTab(touched, false, "podcasts")).toBe("podcasts")
    expect(halfOfTab(touched, false, "books")).toBe("books")
  })

  it("changes every tab at once for a link or a player, which may lead into any of them", () => {
    const linked = { section: "books", seenFirst: false } as const
    expect(halfOfTab(linked, false, "podcasts")).toBe("books")
  })
})

describe("showSection", () => {
  it("knows the half at once, also while hidden tabs wait", () => {
    showSection("books", true)
    expect(sectionNow()).toBe("books")
  })
})
