// LOFI-FORK: "Previously", the short recap after some days away (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { searchChapter } from "./bookSearch"
import { daysAway, recapPieces, retell } from "./recap"

const DAY = 24 * 60 * 60 * 1000

describe("daysAway", () => {
  const now = Date.UTC(2026, 11, 22, 12)

  it("counts whole days once three have gone by", () => {
    expect(daysAway(now - 2.9 * DAY, now)).toBeNull()
    expect(daysAway(now - 3 * DAY, now)).toBe(3)
    expect(daysAway(now - 12.7 * DAY, now)).toBe(12)
  })

  it("is nothing for a book that was never opened", () => {
    expect(daysAway(undefined, now)).toBeNull()
    expect(daysAway(0, now)).toBeNull()
  })
})

describe("recapPieces", () => {
  const chapter = (href: string, text: string) =>
    searchChapter(href, `<body><p>${text}</p></body>`)
  const sentence = "The lamp had burned for eleven winters. "

  it("takes what was read, and nothing from the place on", () => {
    const book = [
      chapter("one.xhtml", sentence.repeat(30)),
      chapter("two.xhtml", "The boat came at last. Nobody was on it."),
    ]
    expect(recapPieces(book, { chapter: 1, at: 23, end: 40 })).toEqual([
      `${sentence.repeat(30).trim()}\nThe boat came at last.`,
    ])
  })

  it("takes the last half hour of a long book, in pieces that end with a sentence", () => {
    const book = [
      chapter("one.xhtml", sentence.repeat(1000)),
      chapter("two.xhtml", sentence.repeat(1000)),
    ]
    const pieces = recapPieces(book, { chapter: 1, at: 8000, end: 8040 })
    expect(pieces).toHaveLength(3)
    for (const piece of pieces) {
      expect(piece.length).toBeLessThanOrEqual(8000)
      expect(piece).toMatch(/^The lamp[^]*winters\.$/)
    }
    expect(pieces.join(" ").length).toBeGreaterThan(20_000)
  })

  it("takes less of a language whose letters weigh more", () => {
    const text =
      "\u706f\u306f\u5341\u4e00\u306e\u51ac\u3092\u7167\u3089\u3057\u305f\u3002".repeat(
        2000,
      )
    const pieces = recapPieces([chapter("one.xhtml", text)], {
      chapter: 0,
      at: text.length,
      end: text.length,
    })
    expect(pieces).toHaveLength(3)
    for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(2000)
  })

  it("has nothing to tell at the start of a book", () => {
    const book = [chapter("one.xhtml", sentence.repeat(50))]
    expect(recapPieces(book, { chapter: 0, at: 400, end: 440 })).toEqual([])
  })
})

describe("retell", () => {
  it("tells each piece on from the ones before", async () => {
    const ask = vi.fn((piece: string, told: string) =>
      Promise.resolve(`${told}${piece}.`),
    )
    expect(await retell(["one", "two", "three"], ask)).toBe("one.two.three.")
    expect(ask.mock.calls).toEqual([
      ["one", ""],
      ["two", "one."],
      ["three", "one.two."],
    ])
  })

  it("goes on after a piece the model will not read", async () => {
    const ask = vi.fn((piece: string, told: string) =>
      Promise.resolve(piece === "two" ? null : `${told}${piece}.`),
    )
    expect(await retell(["one", "two", "three"], ask)).toBe("one.three.")
    expect(await retell(["two"], ask)).toBeNull()
  })
})
