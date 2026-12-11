import { describe, expect, it, vi } from "vitest"

import { type RideTarget, startAll } from "./rideFill"

const target = (id: string): RideTarget => ({
  id,
  url: `https://a.test/${id}.mp3`,
  type: "audio/mpeg",
  language: "en",
  showId: "s1",
  artworkUrl: `https://a.test/${id}.jpg`,
})

describe("startAll", () => {
  it("starts every episode, passing the artwork address last", async () => {
    const start = vi.fn().mockResolvedValue(undefined)
    const result = await startAll([target("a"), target("b")], start)
    expect(result).toEqual({ started: 2, failed: 0, firstError: null })
    expect(start).toHaveBeenNthCalledWith(
      1,
      "a",
      "https://a.test/a.mp3",
      "audio/mpeg",
      false,
      "en",
      "s1",
      "https://a.test/a.jpg",
    )
  })

  it("goes on after one fails and reports the first error", async () => {
    const boom = new Error("boom")
    const start = vi
      .fn()
      .mockRejectedValueOnce(boom)
      .mockRejectedValueOnce(new Error("second"))
      .mockResolvedValue(undefined)
    const result = await startAll(
      [target("a"), target("b"), target("c")],
      start,
    )
    expect(result).toEqual({ started: 1, failed: 2, firstError: boom })
  })

  it("does nothing for no targets", async () => {
    const start = vi.fn()
    expect(await startAll([], start)).toEqual({
      started: 0,
      failed: 0,
      firstError: null,
    })
    expect(start).not.toHaveBeenCalled()
  })
})
