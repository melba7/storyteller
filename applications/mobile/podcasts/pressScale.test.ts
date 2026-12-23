// LOFI-FORK: how far a pressed tile or row gives way (see FORK.md).
import { describe, expect, it } from "vitest"

import { pressLook } from "./pressScale"

describe("pressLook", () => {
  it("shrinks a tile to 0.95 and a full-width row to 0.98", () => {
    expect(pressLook("tile", false)).toEqual({ scale: 0.95, opacity: 1 })
    expect(pressLook("row", false)).toEqual({ scale: 0.98, opacity: 1 })
  })

  it("only dims with Reduce Motion on", () => {
    expect(pressLook("tile", true)).toEqual({ scale: 1, opacity: 0.7 })
    expect(pressLook("row", true)).toEqual({ scale: 1, opacity: 0.7 })
  })
})
