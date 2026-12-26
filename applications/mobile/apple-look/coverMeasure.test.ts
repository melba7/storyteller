// LOFI-FORK: measures the main colours of covers, each once (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { createCoverMeasurer } from "./coverMeasure"
import { createCoverMemory } from "./coverMemory"
import { type MainColor } from "./coverPalette"

const BLUE: MainColor = [0.6, 0.1, 250]
const at = (address: string | null) => () => Promise.resolve(address)

function memoryOf(saved: string | null = null) {
  return createCoverMemory({
    getItem: () => Promise.resolve(saved),
    setItem: () => Promise.resolve(),
  })
}

describe("measuring a cover", () => {
  it("does it once for all who ask at the same time, and never again", async () => {
    const memory = memoryOf()
    const measure = vi.fn(() => Promise.resolve(BLUE))
    const measureCover = createCoverMeasurer(memory, measure)
    await Promise.all([measureCover("a", at("x")), measureCover("a", at("x"))])
    await measureCover("a", at("x"))
    expect(measure).toHaveBeenCalledTimes(1)
    expect(memory.get("a")).toEqual(BLUE)
  })

  it("looks into the file first", async () => {
    const measure = vi.fn(() => Promise.resolve(BLUE))
    const memory = memoryOf('[["a",[0.4,0.1,20]]]')
    await createCoverMeasurer(memory, measure)("a", at("x"))
    expect(measure).not.toHaveBeenCalled()
    expect(memory.get("a")).toEqual([0.4, 0.1, 20])
  })

  it("tries again after a picture could not be read or was not there", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const measure = vi
      .fn<() => Promise<MainColor | null>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(BLUE)
    const memory = memoryOf()
    const measureCover = createCoverMeasurer(memory, measure)
    await measureCover("a", at("x"))
    await measureCover("a", at("x"))
    await measureCover("a", at(null))
    expect(measure).toHaveBeenCalledTimes(2)
    expect(memory.get("a")).toBeUndefined()
    await measureCover("a", at("x"))
    expect(memory.get("a")).toEqual(BLUE)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it("does nothing in an app that can't measure", async () => {
    const locate = vi.fn(at("x"))
    await createCoverMeasurer(memoryOf(), null)("a", locate)
    expect(locate).not.toHaveBeenCalled()
  })
})
