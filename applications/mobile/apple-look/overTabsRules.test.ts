// LOFI-FORK: how high the tab bar and the mini player stand (see FORK.md).
import { describe, expect, it } from "vitest"

import { overTabs } from "./overTabsRules"

describe("overTabs", () => {
  it("is the mini player's top, as measured on Mo's phone", () => {
    // Closed: y 606 of 678. Open: y 597.5 of 669. Open and upright: y 812 of 951.
    expect(overTabs({ strip: true, mini: true })).toBe(678 - 606)
    expect(Math.abs(overTabs({ strip: true, mini: true }) - 71.5)).toBeLessThan(
      1,
    )
    expect(overTabs({ strip: false, mini: true })).toBe(951 - 812)
  })

  it("is the tab bar's top, or a little room beside the strip, without one", () => {
    expect(overTabs({ strip: false, mini: false })).toBe(83)
    expect(overTabs({ strip: true, mini: false })).toBe(24)
  })
})
