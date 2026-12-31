// LOFI-FORK: "Ask anything" about a book without spoilers (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  askPassages,
  askingWords,
  passageAround,
  readAnswer,
  sourceLabel,
} from "./askBook"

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
    const passages = askPassages(chapters, place, "the blind man", {
      whole: true,
    })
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
    expect(letters).toBeLessThanOrEqual(7200)
    expect(passages.length).toBeLessThanOrEqual(9)
  })

  it("leaves small words out before it cuts the last s", () => {
    expect(askingWords("Why does this matter to Livesey?")).toEqual([
      "matter",
      "livesey",
    ])
    expect(askingWords("Where are the ships?")).toEqual(["ship"])
    expect(askingWords("What does Livesey want?")).toEqual(["livesey", "want"])
    expect(askingWords("Why was she hiding?")).toEqual(["hid"])
    for (const ready of [
      "What just happened?",
      "Who is in this scene?",
      "Where are they right now?",
    ]) {
      expect(askingWords(ready)).toEqual([])
    }
  })

  it("finds the name, not the talk, when the question says does", () => {
    // A novel told in the past: "does" stands only in what a few people say, the name everywhere.
    const book = [
      {
        text:
          filler(40) +
          "Livesey wanted the map more than anything in the world. " +
          Array.from(
            { length: 40 },
            (_, i) => `Livesey walked on for the ${i} time. ` + filler(18),
          ).join("") +
          Array.from(
            { length: 5 },
            () =>
              `"What does it matter?" said the man at the bar. ` + filler(18),
          ).join("") +
          filler(40),
      },
    ]
    const end = book[0]!.text.length
    const passages = askPassages(
      book,
      { chapter: 0, at: end, end },
      "What does Livesey want?",
    )
    expect(passages.some((each) => each.text.includes("Livesey wanted"))).toBe(
      true,
    )
  })

  it("brings the passage where a name is first met, and the one before a find", () => {
    const book = [
      {
        text:
          filler(40) +
          "A tall woman called Mrs Harrow kept the house. " +
          filler(120) +
          "Then he spoke. Mrs Harrow said nothing at all. " +
          filler(60),
      },
    ]
    const end = book[0]!.text.length
    const passages = askPassages(
      book,
      { chapter: 0, at: end, end },
      "Who is Mrs Harrow?",
    )
    const text = passages.map((each) => each.text).join(" ")
    expect(text).toContain("A tall woman called Mrs Harrow")
    expect(text).toContain("Mrs Harrow said nothing")
    const found = passages.findIndex((each) =>
      each.text.includes("Harrow said nothing"),
    )
    // The passage before the find is there too, right before it in the book.
    expect(passages[found - 1]!.end).toBe(passages[found]!.at)
  })

  it("takes the question before for one that names nobody", () => {
    const passages = askPassages(chapters, place, "Why did he do that?", {
      earlier: "Who is Black Dog?",
    })
    expect(passages.some((each) => each.text.includes("Black Dog came"))).toBe(
      true,
    )
  })

  it("asks for less when told to", () => {
    const passages = askPassages(chapters, place, "Who is Black Dog?", {
      letters: 1500,
    })
    const letters = passages.reduce((sum, each) => sum + each.text.length, 0)
    expect(letters).toBeLessThanOrEqual(1500)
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

  it("gives no sources for an answer that names no passage", () => {
    expect(readAnswer("**That** has not come up yet.", 2)).toEqual({
      text: "That has not come up yet.",
      cited: [],
    })
  })

  it("shows only the answer after the quotes, with the quotes' passages", () => {
    const said = [
      "Quotes:",
      '[1] "On the day Sadie first met Sam, she had been sent out."',
      '* "It hurts all the time." [3]',
      "",
      "Answer:",
      "They met the day Sadie was sent out of the room.",
      "",
      "She was angry.",
      "",
      "Quotes:",
      '[1] "again"',
    ].join("\n")
    expect(readAnswer(said, 3)).toEqual({
      text: "They met the day Sadie was sent out of the room.\n\nShe was angry.",
      cited: [0, 2],
    })
  })

  it("shows the copied sentences when the answer never came", () => {
    expect(readAnswer('Quotes:\n* "Marx is his roommate." [2]', 2)).toEqual({
      text: '"Marx is his roommate."',
      cited: [1],
    })
  })

  it("names no source when no passage was quoted", () => {
    expect(
      readAnswer("Quotes: none\nAnswer: That has not come up yet.", 2),
    ).toEqual({ text: "That has not come up yet.", cited: [] })
  })
})

describe("sourceLabel", () => {
  it("leaves out a chapter's number and the marks of speech at the start", () => {
    expect(sourceLabel("Chapter 2", "2 On the day Sadie was sent out")).toBe(
      "Chapter 2 · “On the day Sadie was…”",
    )
    expect(sourceLabel("Chapter 4", "“Why do you keep coming?” he asked")).toBe(
      "Chapter 4 · “Why do you keep coming?”…”",
    )
    expect(sourceLabel(undefined, "Sam said")).toBe("“Sam said…”")
  })
})

describe("passageAround", () => {
  const text =
    "One came. Two went home. Three sat down. Four rose up. Five fell. Six slept."
  const at = text.indexOf("Three")
  const end = text.indexOf(" Four")

  it("adds whole sentences before and after the passage", () => {
    expect(passageAround(text, { at, end }, Infinity, 16)).toEqual({
      before: "Two went home. ",
      passage: "Three sat down.",
      after: " Four rose up.",
    })
  })

  it("shows nothing after the reader's place", () => {
    const to = text.indexOf(" Five")
    expect(passageAround(text, { at, end }, to, 100).after).toBe(
      " Four rose up.",
    )
    expect(passageAround(text, { at, end: to + 6 }, to).passage).toBe(
      "Three sat down. Four rose up.",
    )
  })
})

describe("askPassages for a bigger model", () => {
  it("takes more passages and more of the scene before the place", () => {
    const book = [
      { text: "The rain fell on the inn all day long. ".repeat(400) },
    ]
    const place = { chapter: 0, at: 15000, end: 15000 }
    expect(askPassages(book, place, "What now?")).toHaveLength(2)
    expect(
      askPassages(book, place, "What now?", {
        letters: 40000,
        most: 40,
        recent: 8,
      }),
    ).toHaveLength(8)
  })
})
