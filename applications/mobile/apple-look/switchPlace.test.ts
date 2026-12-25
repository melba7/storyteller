import { describe, expect, it } from "vitest"

import { switchPlace } from "./switchPlace"

const open = { width: 951, height: 669, fold: 475.5, left: 36, right: 120 }
const side = { width: 678, height: 466, fold: null, left: 104, right: 20 }

describe("switchPlace", () => {
  it("stands beside the title in the left half of the open phone, clear of title and fold", () => {
    const place = switchPlace({ ...open, strip: true })!
    // "Library" at Mo's text size is 104 wide.
    expect(place.left).toBeGreaterThan(open.left + 104 + 24)
    expect(place.left + place.width).toBe(open.fold - open.left)
    // It is 44 high, with its middle on the middle of the title's letters.
    expect(place.top + 22).toBe(-34.5)
  })

  it("stands at the same place in Library, whose left half is a page of its own", () => {
    const pane = { ...open, width: 475.5, right: 36 }
    expect(switchPlace({ ...pane, strip: true })).toEqual(
      switchPlace({ ...open, strip: true }),
    )
  })

  it("stands before the account button on a closed phone on its side", () => {
    const place = switchPlace({ ...side, strip: true })!
    expect(place.left).toBeGreaterThan(side.left + 104 + 24)
    expect(place.left + place.width).toBeLessThan(side.width - side.right - 44)
  })

  it("has a row of its own where the window is narrow, where iOS draws the title or a field has the row", () => {
    const closed = { width: 466, height: 678, fold: null, left: 20, right: 104 }
    expect(switchPlace({ ...closed, strip: true })).toBeNull()
    expect(switchPlace({ ...side, strip: true, search: true })).toBeNull()
    const upright = { width: 669, height: 951, fold: null, left: 20, right: 20 }
    expect(switchPlace({ ...upright, strip: false })).toBeNull()
  })
})
