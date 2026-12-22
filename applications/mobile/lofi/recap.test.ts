// LOFI-FORK: "Previously", the short recap after some days away (see FORK.md).
import { describe, expect, it } from "vitest"

import { searchChapter } from "./bookSearch"
import { daysAway, recapPieces, retell, toldSentences } from "./recap"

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
      chapter("one.xhtml", sentence.repeat(25)),
      chapter("two.xhtml", "The boat came at last. Nobody was on it."),
    ]
    expect(recapPieces(book, { chapter: 1, at: 23, end: 40 })).toEqual([
      {
        before: "",
        parts: [`${sentence.repeat(25).trim()}\nThe boat came at last.`],
      },
    ])
  })

  it("asks about the last quarter of an hour, minute by minute", () => {
    const book = [
      chapter("one.xhtml", sentence.repeat(1000)),
      chapter("two.xhtml", sentence.repeat(1000)),
    ]
    const pieces = recapPieces(book, { chapter: 1, at: 8000, end: 8040 })
    expect(pieces).toHaveLength(3)
    for (const { before, parts } of pieces) {
      expect(parts).toHaveLength(4)
      for (const part of parts) {
        expect(part.length).toBeLessThanOrEqual(1000)
        expect(part.length).toBeGreaterThan(900)
        expect(part).toMatch(/^The lamp[^]*winters\.$/)
      }
      // Who is meant by "he" may only stand in the words before.
      expect(before).toMatch(/^The lamp[^]*winters\.$/)
      expect(before.length).toBeLessThanOrEqual(400)
    }
  })

  it("goes on from one question to the next without a gap", () => {
    const text = Array.from(
      { length: 200 },
      (_, i) => `This is sentence number ${i}. `,
    ).join("")
    const pieces = recapPieces([chapter("one.xhtml", text)], {
      chapter: 0,
      at: text.length,
      end: text.length,
    })
    expect(pieces.map(({ parts }) => parts.length)).toEqual([2, 4])
    expect(pieces.flatMap(({ parts }) => parts).join(" ")).toBe(text.trim())
    expect(pieces[0]!.before).toBe("")
    expect(pieces[0]!.parts[1]).toContain(pieces[1]!.before)
  })

  it("puts a few words that are left at the front to the part after them", () => {
    const book = [chapter("one.xhtml", `So. ${sentence.repeat(25)}`)]
    const { text } = book[0]!
    expect(
      recapPieces(book, { chapter: 0, at: text.length, end: text.length }),
    ).toEqual([{ before: "", parts: [text] }])
  })

  it("leaves out a single minute at the front", () => {
    const minutes = (count: number) => {
      const book = [chapter("one.xhtml", sentence.repeat(25 * count))]
      const at = book[0]!.text.length
      return recapPieces(book, { chapter: 0, at, end: at }).map(
        ({ parts }) => parts.length,
      )
    }
    expect(minutes(5)).toEqual([4])
    expect(minutes(9)).toEqual([4, 4])
  })

  it("takes less of a language whose letters weigh more", () => {
    const text =
      "\u706f\u306f\u5341\u4e00\u306e\u51ac\u3092\u7167\u3089\u3057\u305f\u3002".repeat(
        2000,
      )
    // At the start of a chapter no word of it is read yet.
    const book = [chapter("one.xhtml", text), chapter("two.xhtml", text)]
    for (const at of [0, 5000]) {
      const pieces = recapPieces(book, { chapter: 1, at, end: at })
      expect(pieces).toHaveLength(3)
      for (const part of pieces.flatMap(({ parts }) => parts)) {
        expect(part.length).toBeLessThanOrEqual(250)
      }
    }
  })

  it("is not taken in by a foreign word", () => {
    const text = `\u706f means lamp. ${sentence.repeat(100)}`
    const pieces = recapPieces([chapter("one.xhtml", text)], {
      chapter: 0,
      at: text.length,
      end: text.length,
    })
    expect(pieces.at(-1)!.parts[0]!.length).toBeGreaterThan(900)
  })

  it("has nothing to tell at the start of a book", () => {
    const book = [chapter("one.xhtml", sentence.repeat(50))]
    expect(recapPieces(book, { chapter: 0, at: 400, end: 440 })).toEqual([])
  })
})

describe("toldSentences", () => {
  it("takes the numbers off", () => {
    expect(
      toldSentences(
        "1. Marit came to Holm.\n\n2. **Osk** heard a bell.\n[3] 96 people sang!",
      ),
    ).toEqual(["Marit came to Holm.", "Osk heard a bell.", "96 people sang!"])
    expect(toldSentences("1. \u6797\u79cb\u6765\u4e86\u3002")).toEqual([
      "\u6797\u79cb\u6765\u4e86\u3002",
    ])
  })

  it("leaves out what is no sentence: a heading, and a last one that was cut off", () => {
    expect(
      toldSentences(
        "Sure, here is a summary:\n1. The boat came.\n2. Nobody was on",
      ),
    ).toEqual(["The boat came."])
  })

  it("says a thing once when the model goes round in circles", () => {
    expect(
      toldSentences("1. Anton waited.\n2. Anton waited.\n3. Anton waited."),
    ).toEqual(["Anton waited."])
  })
})

describe("retell", () => {
  const piece = (name: string) => ({ before: "", parts: [name] })
  const three = [piece("one"), piece("two"), piece("three")]

  it("tells piece by piece, and shows each as soon as it is told", async () => {
    const seen: string[][] = []
    const told = await retell(
      three,
      ({ parts }) => Promise.resolve(`1. Then ${parts[0]}.\n2. And more.`),
      (sofar) => seen.push(sofar),
    )
    expect(told).toEqual([
      "Then one. And more.",
      "Then two. And more.",
      "Then three. And more.",
    ])
    expect(seen).toEqual([told.slice(0, 1), told.slice(0, 2), told])
  })

  it("goes on after a piece the model will not read", async () => {
    const ask = ({ parts }: { parts: string[] }) =>
      Promise.resolve(parts[0] === "two" ? null : `1. Then ${parts[0]}.`)
    expect(await retell(three, ask, () => {})).toEqual([
      "Then one.",
      "Then three.",
    ])
    expect(await retell([piece("two")], ask, () => {})).toEqual([])
  })
})
