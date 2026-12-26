// LOFI-FORK: the main colours of covers, kept from one start of the app to the next (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { MOST_COVERS, createCoverMemory, parseCovers } from "./coverMemory"

/** A storage in memory, with what it holds. */
function storage(saved: string | null = null) {
  const held = { value: saved }
  return {
    held,
    getItem: () => Promise.resolve(held.value),
    setItem: (_: string, value: string) => {
      held.value = value
      return Promise.resolve()
    },
  }
}

describe("the memory of covers' colours", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it("has what was measured before the app was started again", async () => {
    const file = storage()
    const before = createCoverMemory(file)
    before.put("https://a.example/1.jpg", [0.61234, 0.13, 250.5, 0.2])
    await vi.advanceTimersByTimeAsync(5000)

    const after = createCoverMemory(file)
    expect(after.get("https://a.example/1.jpg")).toBeUndefined()
    await after.load()
    expect(after.get("https://a.example/1.jpg")).toEqual([
      0.612, 0.13, 250.5, 0.2,
    ])
  })

  it("tells a page that waits, and writes many covers at once", async () => {
    const file = storage()
    const write = vi.spyOn(file, "setItem")
    const memory = createCoverMemory(file)
    const told = vi.fn()
    const stop = memory.subscribe(told)
    memory.put("a", [0.5, 0.1, 10])
    memory.put("b", [0.5, 0.1, 20])
    expect(told).toHaveBeenCalledTimes(2)
    stop()
    memory.put("c", [0.5, 0.1, 30])
    expect(told).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(5000)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it("lets a colour that was just measured win over the file", async () => {
    const memory = createCoverMemory(storage('[["a",[0.1,0.1,10]]]'))
    memory.put("a", [0.9, 0.1, 10])
    await memory.load()
    expect(memory.get("a")).toEqual([0.9, 0.1, 10])
  })

  it("forgets the oldest covers", () => {
    const memory = createCoverMemory(storage())
    for (let at = 0; at <= MOST_COVERS; at++) memory.put(`${at}`, [0.5, 0, 0])
    expect(memory.get("0")).toBeUndefined()
    expect(memory.get("1")).toBeDefined()
    expect(memory.get(`${MOST_COVERS}`)).toBeDefined()
  })

  it("starts empty when the file is broken", () => {
    expect(parseCovers(null)).toEqual([])
    expect(parseCovers("{oops")).toEqual([])
    expect(parseCovers('{"a":1}')).toEqual([])
    expect(
      parseCovers(
        '[["a",[0.5,0.1,10]],["b","red"],["c",[1,null,2]],[4,[1,1,1]]]',
      ),
    ).toEqual([["a", [0.5, 0.1, 10]]])
  })
})
