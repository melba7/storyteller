// LOFI-FORK: what an import of shows says when it is done (see FORK.md).
import { describe, expect, it } from "vitest"

import { importResult } from "./importResult"

const failed = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    title: `Show ${index + 1}`,
    reason: "no answer",
  }))

describe("the end of an import", () => {
  it("is one line when all went well", () => {
    expect(importResult({ added: 3, alreadyFollowed: 2, failed: [] })).toBe(
      "3 added, 2 already followed",
    )
  })

  it("names the first five that failed and counts the rest", () => {
    const lines = importResult({
      added: 1,
      alreadyFollowed: 0,
      failed: failed(8),
    }).split("\n")
    expect(lines).toHaveLength(7)
    expect(lines[1]).toBe("Show 1: no answer")
    expect(lines[6]).toBe("and 3 more failed")
    expect(
      importResult({ added: 0, alreadyFollowed: 0, failed: failed(5) }),
    ).not.toContain("more failed")
  })
})
