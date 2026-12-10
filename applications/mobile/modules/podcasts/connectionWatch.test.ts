// LOFI-FORK: the podcasts section's refresh tests (see FORK.md).
import { describe, expect, it } from "vitest"

import { HUNG_MS, connectionWatch } from "./connectionWatch"

describe("connectionWatch", () => {
  it("gives up when a whole batch of reads hung and failed", () => {
    const watch = connectionWatch(4)
    for (let key = 0; key < 4; key++) watch.start(key, 0)
    for (let key = 0; key < 4; key++) watch.end(key, 30_000, true)
    expect(watch.shouldGiveUp(30_000)).toBe(true)
  })

  it("gives up as soon as the first read fails if the others are hung too", () => {
    // The four reads started together; at 30 s one has failed and three are still going.
    const watch = connectionWatch(4)
    for (let key = 0; key < 4; key++) watch.start(key, 0)
    expect(watch.shouldGiveUp(HUNG_MS - 1)).toBe(false)
    watch.end(0, 30_000, true)
    expect(watch.shouldGiveUp(30_000)).toBe(true)
  })

  it("does not give up for one dead feed among others that just started", () => {
    const watch = connectionWatch(4)
    watch.start(0, 0)
    for (let key = 1; key < 4; key++) watch.start(key, 28_000)
    watch.end(0, 30_000, true)
    expect(watch.shouldGiveUp(30_000)).toBe(false)
  })

  it("does not count reads that failed quickly (a 404, a feed that does not parse)", () => {
    const watch = connectionWatch(4)
    for (let key = 0; key < 8; key++) {
      watch.start(key, key * 100)
      watch.end(key, key * 100 + 200, true)
    }
    expect(watch.shouldGiveUp(1_000)).toBe(false)
  })

  it("starts counting again after a read that worked", () => {
    const watch = connectionWatch(4)
    for (let key = 0; key < 3; key++) {
      watch.start(key, 0)
      watch.end(key, 30_000, true)
    }
    watch.start(3, 30_000)
    watch.end(3, 30_500, false)
    expect(watch.shouldGiveUp(30_500)).toBe(false)
  })
})
