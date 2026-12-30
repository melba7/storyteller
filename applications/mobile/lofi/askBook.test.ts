// LOFI-FORK: "Ask anything" about a book without spoilers (see FORK.md).
import { describe, expect, it } from "vitest"

import { askPassages, readAnswer } from "./askBook"

const filler = (n: number) =>
  "The rain fell on the inn all day long. ".repeat(n)

// Chapter one meets Black Dog; chapter two is where the listener is; chapter three comes later.
const chapters = [
  {
    text:
      filler(40) +
      "A pale man called Black Dog came asking for Bill. " +
      filler(40),
  },
  { text: filler(30) + "Jim sat by the captain. " + filler(30) },
  { text: "Black Dog came back with the blind man and the treasure map. " },
]
const place = { chapter: 1, at: 1200, end: 1300 }

describe("askPassages", () => {
  it("never reads past the place", () => {
    const passages = askPassages(chapters, place, "Who is Black Dog?")
    expect(passages.every((each) => each.chapter <= 1)).toBe(true)
    const last = passages.at(-1)!
    expect(last.chapter).toBe(1)
    expect(last.end).toBeLessThanOrEqual(place.end)
    expect(passages.map((each) => each.text).join(" ")).not.toContain("blind")
  })

  it("finds the passage with the question's rare words, and keeps the scene", () => {
    const passages = askPassages(chapters, place, "Who is Black Dog?")
    expect(passages.some((each) => each.text.includes("Black Dog came"))).toBe(
      true,
    )
    // The two passages before the place are always there, and in the book's order.
    expect(passages.filter((each) => each.chapter === 1)).toHaveLength(2)
    const order = passages.map((each) => each.chapter * 1e6 + each.at)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it("reads only the scene for a question without telling words", () => {
    const passages = askPassages(chapters, place, "What just happened?")
    expect(passages).toHaveLength(2)
    expect(passages.every((each) => each.chapter === 1)).toBe(true)
  })

  it("reads the whole book when asked to", () => {
    const passages = askPassages(chapters, place, "the blind man", true)
    expect(passages.some((each) => each.text.includes("blind man"))).toBe(true)
  })

  it("stays within what the phone's model can read", () => {
    const long = [{ text: "Bill drank rum. ".repeat(3000) }]
    const passages = askPassages(
      long,
      { chapter: 0, at: 40000, end: 40000 },
      "Bill rum",
    )
    const letters = passages.reduce((sum, each) => sum + each.text.length, 0)
    expect(letters).toBeLessThanOrEqual(4800)
    expect(passages.length).toBeLessThanOrEqual(6)
  })

  it("gives nothing for an empty book", () => {
    expect(askPassages([], { chapter: 0, at: 0, end: 0 }, "who")).toEqual([])
  })
})

describe("readAnswer", () => {
  it("takes the passage numbers out and keeps those that exist", () => {
    expect(
      readAnswer("He is a pirate [2]. He fled [1, 3]. Odd [9].", 3),
    ).toEqual({ text: "He is a pirate. He fled. Odd.", cited: [0, 1, 2] })
  })

  it("counts every passage when none is named", () => {
    expect(readAnswer("**He** is a pirate.", 2)).toEqual({
      text: "He is a pirate.",
      cited: [0, 1],
    })
  })
})
