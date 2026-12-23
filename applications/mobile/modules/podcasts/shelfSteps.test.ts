import { describe, expect, it } from "vitest"

import { FIRST_SHELVES, nextShelfCount } from "./shelfSteps"

describe("nextShelfCount", () => {
  it("reaches every shelf in steps and stops there", () => {
    const seen = [FIRST_SHELVES]
    while (nextShelfCount(seen.at(-1)!, 9) !== seen.at(-1)) {
      seen.push(nextShelfCount(seen.at(-1)!, 9))
    }
    expect(seen).toEqual([2, 4, 6, 8, 9])
  })

  it("never takes back a drawn shelf when the list gets shorter", () => {
    expect(nextShelfCount(8, 3)).toBe(8)
    expect(nextShelfCount(FIRST_SHELVES, 0)).toBe(FIRST_SHELVES)
  })
})
