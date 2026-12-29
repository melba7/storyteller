import { describe, expect, it } from "vitest"

import { readerPlace } from "./readerPlace"
import { lockFace, lockSpot } from "./touchLock"

const none = { top: 0, bottom: 0, left: 0, right: 0 }

describe("the lock in the reader", () => {
  it("looks different on and off, so one glance tells", () => {
    const off = lockFace(false)
    const on = lockFace(true)
    expect(off.symbol).toBe("lock.open")
    expect(on.symbol).toBe("lock.fill")
    expect(off.filled).toBe(false)
    expect(on.filled).toBe(true)
    expect(on.label).not.toBe(off.label)
    expect(on.words).toBe("Locked")
    expect(off.words).toBeNull()
  })

  it("stands beside Back in the row on top, at the left", () => {
    const { bar } = readerPlace(
      { width: 402, height: 874 },
      { ...none, top: 62, bottom: 34 },
      null,
    )
    // Back is 48 wide at the row's left, and the next round button is 10 further.
    expect(lockSpot(bar)).toEqual({ top: 62, left: 16 + 48 + 10 })
  })

  it("stands under the other buttons in the strip, on the strip's side", () => {
    const right = readerPlace(
      { width: 466, height: 678 },
      { ...none, right: 84 },
      "trailing",
    ).bar
    const left = readerPlace({ width: 470, height: 669 }, none, "leading").bar
    // Back (48), the gap (12), four buttons of 52 and the gap again.
    expect(lockSpot(right)).toEqual({ top: 174 + 280, right: 24 })
    expect(lockSpot(left)).toEqual({ top: 24 + 280, left: 24 })
  })
})
