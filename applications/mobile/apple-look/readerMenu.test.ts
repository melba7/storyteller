import { describe, expect, it } from "vitest"

import {
  type ReaderMenu,
  menuAfterCleared,
  menuForHighlight,
  menuForWords,
} from "./readerMenu"

const locator = { href: "chapter1.xhtml", type: "text/html" }
const highlight = "11111111-1111-4111-8111-111111111111" as const

describe("the reader's small menu", () => {
  it("opens for the words that were selected, and closes when they are not any more", () => {
    const menu = menuForWords({ x: 10, y: 20, locator })
    expect(menu).toEqual({ x: 10, y: 20, locator, highlight: null })
    expect(menuAfterCleared(menu)).toBeNull()
  })

  it("stays open for a highlight when the page says nothing is selected", () => {
    // The tap that opens it clears the page's selection too, and the page says so a moment later.
    const menu = menuForHighlight({ x: 10, y: 20, id: highlight }, locator)
    expect(menuAfterCleared(menu)).toBe(menu)
  })

  it("forgets the highlight when other words are selected", () => {
    let menu: ReaderMenu | null = menuForHighlight(
      { x: 10, y: 20, id: highlight },
      locator,
    )
    menu = menuForWords({ x: 30, y: 40, locator })
    expect(menu.highlight).toBeNull()
  })

  it("has nothing to close when it is closed", () => {
    expect(menuAfterCleared(null)).toBeNull()
  })
})
