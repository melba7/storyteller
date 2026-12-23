// LOFI-FORK: the podcasts section's search (see FORK.md).
import { describe, expect, it } from "vitest"

import { searchPending } from "./searchPending"

describe("searchPending", () => {
  it("is pending for words no search has run for", () => {
    expect(searchPending("news", "")).toBe(true)
    expect(searchPending("news now", "news")).toBe(true)
  })

  it("is not pending once those words ran, or with no words", () => {
    expect(searchPending(" news ", "news")).toBe(false)
    expect(searchPending("  ", "news")).toBe(false)
  })
})
