// LOFI-FORK: the podcasts section's screens (see FORK.md).
import { describe, expect, it } from "vitest"

import { rowHeightFor } from "./playerFrame"

describe("rowHeightFor", () => {
  it("is as written up to the text size it was written for", () => {
    expect(rowHeightFor(56, 1.118)).toBe(56)
    expect(rowHeightFor(76, 1)).toBe(76)
    expect(rowHeightFor(76, 0.8)).toBe(76)
  })
  it("grows with larger text and stops at 1.5 times iOS's normal size", () => {
    expect(rowHeightFor(64, 1.2)).toBe(69)
    expect(rowHeightFor(64, 3)).toBe(86)
  })
})
