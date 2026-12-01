import { describe, expect, it } from "vitest"

import { isUnchanged, markKey, markValue, storedMark } from "./feedMarks"

describe("feed marks", () => {
  it("keeps one mark per show", () => {
    expect(markKey("abc")).toBe("feed-mark:abc")
  })

  it("keeps the mark with the address it was read from", () => {
    const value = markValue("https://a.example/feed", "m1")
    expect(JSON.parse(value)).toEqual({
      url: "https://a.example/feed",
      mark: "m1",
    })
    expect(storedMark(value, "https://a.example/feed")).toBe("m1")
  })

  it("starts over when the feed moved", () => {
    const value = markValue("https://a.example/feed", "m1")
    expect(storedMark(value, "https://b.example/feed")).toBeNull()
  })

  it("ignores a missing or broken value", () => {
    expect(storedMark(null, "u")).toBeNull()
    expect(storedMark("", "u")).toBeNull()
    expect(storedMark("not json", "u")).toBeNull()
    expect(storedMark("[1]", "u")).toBeNull()
    expect(storedMark('{"url":"u"}', "u")).toBeNull()
    expect(storedMark('{"url":"u","mark":""}', "u")).toBeNull()
    expect(storedMark('{"url":"u","mark":5}', "u")).toBeNull()
  })

  it("tells an unchanged answer from a feed", () => {
    expect(isUnchanged({ unchanged: true })).toBe(true)
    expect(isUnchanged({ title: "T", description: "", episodes: [] })).toBe(
      false,
    )
  })
})
