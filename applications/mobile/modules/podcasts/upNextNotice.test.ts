import { describe, expect, it } from "vitest"

import { passedOverNotice } from "./upNextNotice"

describe("passedOverNotice", () => {
  it("says nothing when none were passed over", () => {
    expect(passedOverNotice(undefined)).toBeNull()
    expect(passedOverNotice(0)).toBeNull()
    expect(passedOverNotice(-1)).toBeNull()
    expect(passedOverNotice(Number.NaN)).toBeNull()
  })

  it("says it for one episode", () => {
    expect(passedOverNotice(1)).toBe(
      "1 episode isn't on your phone. It stays in Up Next.",
    )
  })

  it("says it for several", () => {
    expect(passedOverNotice(3)).toBe(
      "3 episodes aren't on your phone. They stay in Up Next.",
    )
  })
})
