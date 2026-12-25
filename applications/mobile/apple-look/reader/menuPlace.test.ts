// LOFI-FORK: tests for the place of the menu of selected words (see FORK.md).
import { describe, expect, it } from "vitest"

import { menuPlace } from "./menuPlace"
import { readerPlace } from "./readerPlace"

const none = { top: 0, bottom: 0, left: 0, right: 0 }
const menu = { width: 317, height: 52 }
const CLOSED = { width: 466, height: 678 }
const OPEN = { width: 951, height: 669 }

describe("the menu of selected words", () => {
  it("stands above the words, in the middle of them", () => {
    const place = readerPlace(OPEN, none, "trailing")
    expect(menuPlace({ x: 260, y: 300 }, menu, OPEN, place)).toEqual({
      left: 260 - 317 / 2,
      top: 240,
    })
  })

  it("leaves the buttons in the strip free", () => {
    const right = readerPlace(CLOSED, none, "trailing")
    const { left } = menuPlace({ x: 360, y: 300 }, menu, CLOSED, right)
    expect(left + menu.width).toBe(466 - 84 - 8)
    const onItsSide = { width: 678, height: 466 }
    const strip = readerPlace(onItsSide, none, "leading")
    expect(menuPlace({ x: 120, y: 300 }, menu, onItsSide, strip).left).toBe(92)
  })

  it("stays on the page of its words, beside the fold", () => {
    const place = readerPlace(OPEN, none, "trailing")
    const at = (x: number) => menuPlace({ x, y: 300 }, menu, OPEN, place).left
    expect(at(440) + menu.width).toBeLessThan(place.fold!)
    expect(at(510)).toBeGreaterThan(place.fold!)
  })

  it("stands under the words of a page's first lines", () => {
    const place = readerPlace(OPEN, none, "trailing")
    expect(menuPlace({ x: 260, y: 30 }, menu, OPEN, place).top).toBe(70)
  })
})
