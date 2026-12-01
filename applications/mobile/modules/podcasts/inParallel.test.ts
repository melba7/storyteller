import { describe, expect, it } from "vitest"

import { inParallel } from "./inParallel"

const later = () => new Promise<void>((resolve) => setTimeout(resolve, 1))

describe("inParallel", () => {
  it("keeps the results in the order of the items", async () => {
    const results = await inParallel([30, 1, 10], 2, async (ms, index) => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      return `${index}:${ms}`
    })
    expect(results).toEqual([
      { status: "fulfilled", value: "0:30" },
      { status: "fulfilled", value: "1:1" },
      { status: "fulfilled", value: "2:10" },
    ])
  })

  it("runs no more jobs at once than the limit", async () => {
    let running = 0
    let most = 0
    await inParallel(
      Array.from({ length: 10 }, (_, at) => at),
      3,
      async () => {
        running += 1
        most = Math.max(most, running)
        await later()
        running -= 1
      },
    )
    expect(most).toBe(3)
  })

  it("reports a failure in its slot and carries on", async () => {
    const results = await inParallel([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error("no")
      return n
    })
    expect(results[0]).toEqual({ status: "fulfilled", value: 1 })
    expect(results[1]?.status).toBe("rejected")
    expect(results[2]).toEqual({ status: "fulfilled", value: 3 })
  })

  it("gives an empty list for no items", async () => {
    expect(await inParallel([], 4, async () => 1)).toEqual([])
  })
})
