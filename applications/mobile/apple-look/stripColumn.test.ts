// LOFI-FORK: tests for a page's own column of buttons in a closed iPhone Duo's strip (see FORK.md).
import { describe, expect, it } from "vitest"

import { stripButton, stripColumn } from "./stripColumn"

const lying = { width: 678, height: 466 }
/** What the camera takes of the strip there: it ends 66 pt from the edge. */
const CAMERA = 66
/** The reader's column: the way back, 4 pt, and the capsule with eight buttons. */
const READER = 44 + 4 + 4 + 8 * 40 + 4

describe("stripColumn", () => {
  it("leaves the column where it is on an upright phone and on an open Duo", () => {
    expect(stripColumn({ width: 466, height: 678 }, "trailing")).toBeNull()
    expect(stripColumn({ width: 951, height: 669 }, "trailing")).toBeNull()
  })

  it("starts below the camera on a closed Duo that lies with the camera at the left", () => {
    const column = stripColumn(lying, "leading")
    expect(column?.justifyContent).toBe("flex-start")
    expect(column?.paddingTop).toBeGreaterThan(CAMERA)
    // The whole column is on the screen.
    expect((column?.paddingTop ?? 0) + READER).toBeLessThan(lying.height)
  })

  it("ends above the camera when it lies with the camera at the right", () => {
    const column = stripColumn(lying, "trailing")
    expect(column?.justifyContent).toBe("flex-start")
    expect(column?.paddingTop).toBeGreaterThan(0)
    expect((column?.paddingTop ?? 0) + READER).toBeLessThan(
      lying.height - CAMERA,
    )
  })
})

describe("stripButton", () => {
  it("stands in the middle of the strip, where a column's first button does", () => {
    expect(stripButton(lying, "leading", { left: 84, right: 0 })).toEqual({
      top: stripColumn(lying, "leading")?.paddingTop,
      left: 20,
    })
    expect(stripButton(lying, "trailing", { left: 0, right: 84 })).toEqual({
      top: stripColumn(lying, "trailing")?.paddingTop,
      right: 20,
    })
  })

  it("is nowhere on a phone without a strip", () => {
    const phone = { width: 874, height: 402 }
    expect(stripButton(phone, null, { left: 62, right: 62 })).toBeNull()
  })
})
