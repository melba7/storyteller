import { describe, expect, it } from "vitest"

import { refreshProblem } from "./refreshProblem"

describe("refreshProblem", () => {
  it("names one to three shows that failed", () => {
    expect(refreshProblem(["A"])).toBe("Couldn't refresh A.")
    expect(refreshProblem(["A", "B", "C"])).toBe("Couldn't refresh A, B, C.")
  })

  it("counts the shows when more than three failed, as it does when the phone is offline", () => {
    expect(refreshProblem(["A", "B", "C", "D"])).toBe(
      "Couldn't refresh 4 shows. Check your connection.",
    )
    const many = Array.from({ length: 40 }, (_, i) => `Show ${i}`)
    expect(refreshProblem(many)).toBe(
      "Couldn't refresh 40 shows. Check your connection.",
    )
  })
})
