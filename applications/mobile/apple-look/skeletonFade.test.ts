// LOFI-FORK: when the loading shapes are seen, and from where they fade (see FORK.md).
import { describe, expect, it } from "vitest"

import { SHAPES_WAIT, shapesSeen } from "./skeletonFade"

const BEGAN = 1_800_000_000_000
const seenAfter = (ms: number) => shapesSeen(BEGAN, BEGAN + ms)

describe("the loading shapes of a page", () => {
  it("are not seen at all when the content is there sooner than they are", () => {
    for (const ms of [0, 16, 120, SHAPES_WAIT]) expect(seenAfter(ms)).toBe(0)
    // They were taken away before iOS had them.
    expect(shapesSeen(null, BEGAN)).toBe(0)
  })

  it("fade from what is seen of them, and from full only once they have come", () => {
    expect(seenAfter(SHAPES_WAIT + 50)).toBeCloseTo(0.25)
    expect(seenAfter(SHAPES_WAIT + 200)).toBe(1)
    expect(seenAfter(60_000)).toBe(1)
  })
})
