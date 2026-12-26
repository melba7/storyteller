// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type SearchDoc,
  allowedTypos,
  cleanRelated,
  editDistance,
  makeDoc,
  normalize,
  queryWords,
  rankEpisodes,
  scoreDoc,
  tokens,
  wordMatch,
} from "./fuzzySearch"

const doc = (
  id: string,
  title: string,
  extra: Partial<{
    showTitle: string
    notes: string
    publishedAt: number | null
  }> = {},
): SearchDoc =>
  makeDoc({
    id,
    title,
    showTitle: extra.showTitle ?? "",
    notes: extra.notes ?? "",
    publishedAt: extra.publishedAt === undefined ? 1 : extra.publishedAt,
  })

describe("normalize and tokens", () => {
  it("lowercases, drops accents and apostrophes, and turns other punctuation into spaces", () => {
    expect(normalize("Don't Café—Río")).toBe("dont cafe rio")
    expect(normalize("Don’t  stop")).toBe("dont stop")
    expect(tokens("  Hello, World! 100%")).toEqual(["hello", "world", "100"])
    expect(tokens("")).toEqual([])
  })
})

describe("editDistance", () => {
  it("counts edits and counts a swap of neighbours as one", () => {
    expect(editDistance("kitten", "sitting", 5)).toBe(3)
    expect(editDistance("teh", "the", 2)).toBe(1)
    expect(editDistance("same", "same", 2)).toBe(0)
  })
  it("gives max + 1 when over the limit", () => {
    expect(editDistance("kitten", "sitting", 2)).toBe(3)
    expect(editDistance("abcdef", "uvwxyz", 1)).toBe(2)
  })
})

describe("allowedTypos", () => {
  it("allows more typos in longer words", () => {
    expect(allowedTypos("cat")).toBe(0)
    expect(allowedTypos("moon")).toBe(1)
    expect(allowedTypos("planet")).toBe(1)
    expect(allowedTypos("elefant")).toBe(2)
    expect(allowedTypos("elephants")).toBe(2)
  })
})

describe("wordMatch", () => {
  it("scores exact, prefix, typo and inside-a-word matches", () => {
    expect(wordMatch("space", ["the", "space"], false)).toBe(1)
    expect(wordMatch("spa", ["space"], false)).toBe(0.9)
    expect(wordMatch("spce", ["space"], false)).toBe(0.6)
    expect(wordMatch("pace", ["space"], false)).toBe(0.5)
    expect(wordMatch("zzzz", ["space"], false)).toBe(0)
  })
  it("lets only the last typed word match by a short prefix", () => {
    expect(wordMatch("s", ["space"], true)).toBe(0.9)
    expect(wordMatch("s", ["space"], false)).toBe(0)
    expect(wordMatch("sp", ["space"], false)).toBe(0)
  })
  it("does not treat a short word as a typo of another", () => {
    expect(wordMatch("cat", ["car"], true)).toBe(0)
  })
})

describe("scoreDoc and rankEpisodes", () => {
  it("finds a word with a typo", () => {
    const docs = [doc("a", "The Elephant in the Room"), doc("b", "Cars")]
    expect(rankEpisodes("elefant", docs)).toEqual(["a"])
  })
  it("finds words in any order and by a short start", () => {
    expect(rankEpisodes("race space", [doc("a", "The Space Race")])).toEqual([
      "a",
    ])
    expect(rankEpisodes("econ", [doc("a", "Economics Explained")])).toEqual([
      "a",
    ])
  })
  it("matches a one-letter last word only as a start", () => {
    const docs = [doc("a", "Space Race"), doc("b", "Moon Base")]
    expect(rankEpisodes("space r", docs)).toEqual(["a"])
    expect(rankEpisodes("s race", docs)).toEqual([])
  })
  it("reads the show's name too", () => {
    const docs = [doc("a", "Election night", { showTitle: "The Daily" })]
    expect(rankEpisodes("daily election", docs)).toEqual(["a"])
  })
  it("puts a title hit above a notes-only hit", () => {
    const docs = [
      doc("notes", "Other", { notes: "all about rockets", publishedAt: 9 }),
      doc("title", "Rockets", { publishedAt: 1 }),
    ]
    expect(rankEpisodes("rockets", docs)).toEqual(["title", "notes"])
  })
  it("puts an exact word above a typo", () => {
    const docs = [
      doc("typo", "Rockts", { publishedAt: 9 }),
      doc("ok", "Rockets"),
    ]
    expect(rankEpisodes("rockets", docs)).toEqual(["ok", "typo"])
  })
  it("puts the whole phrase above scattered words", () => {
    const docs = [
      doc("scattered", "Space and the Race", { publishedAt: 9 }),
      doc("phrase", "Space Race", { publishedAt: 1 }),
    ]
    expect(rankEpisodes("space race", docs)).toEqual(["phrase", "scattered"])
  })
  it("breaks ties with the newest first and undated last, then by id", () => {
    const docs = [
      doc("c", "Moon", { publishedAt: null }),
      doc("b", "Moon", { publishedAt: 5 }),
      doc("a", "Moon", { publishedAt: 5 }),
      doc("d", "Moon", { publishedAt: 9 }),
    ]
    expect(rankEpisodes("moon", docs)).toEqual(["d", "a", "b", "c"])
  })
  it("returns nothing for blank input and keeps to the limit", () => {
    const docs = [doc("a", "Moon"), doc("b", "Moon base")]
    expect(rankEpisodes("   ", docs)).toEqual([])
    expect(rankEpisodes("!!", docs)).toEqual([])
    expect(rankEpisodes("moon", docs, 1)).toHaveLength(1)
  })
  it("ignores HTML tags in the notes", () => {
    const docs = [
      doc("a", "Other", { notes: "<p>a <strong>bold</strong> idea</p>" }),
    ]
    expect(rankEpisodes("strong", docs)).toEqual([])
    expect(rankEpisodes("bold", docs)).toEqual(["a"])
  })
  it("needs every word of a short query", () => {
    expect(rankEpisodes("moon mars", [doc("a", "Moon base")])).toEqual([])
  })
  it("lets a long query miss one word, ranked below a full match", () => {
    const docs = [
      doc("miss", "Moon base landing", { publishedAt: 9 }),
      doc("full", "Moon base landing plans", { publishedAt: 1 }),
    ]
    expect(rankEpisodes("moon base landing plans", docs)).toEqual([
      "full",
      "miss",
    ])
    expect(
      rankEpisodes("moon base landing plans", [doc("x", "Moon base")]),
    ).toEqual([])
  })
  it("matches related words, but below a direct match", () => {
    const d = doc("a", "The automobile")
    const direct = doc("b", "The car")
    const query = tokens("car")
    expect(scoreDoc(query, d)).toBe(0)
    const related = scoreDoc(query, d, [["automobile"]])
    expect(related).toBeGreaterThan(0)
    expect(related).toBeLessThan(scoreDoc(query, direct, [["automobile"]]))
    expect(rankEpisodes("car", [d, direct], 10, [["automobile"]])).toEqual([
      "b",
      "a",
    ])
  })
  it("ranks thousands of episodes quickly", () => {
    const filler = Array.from({ length: 150 }, (_, i) => `word${i}`).join(" ")
    const docs = Array.from({ length: 3000 }, (_, i) =>
      doc(`e${i}`, `Episode ${i}`, { showTitle: "Show", notes: filler }),
    )
    const start = performance.now()
    rankEpisodes("episode word12 shw", docs)
    expect(performance.now() - start).toBeLessThan(1000)
  })
})

describe("cleanRelated", () => {
  it("lowercases and drops accents, the word itself and repeats", () => {
    expect(
      cleanRelated(
        ["car", "x"],
        [["Automobile", "CAR", "vehicle", "vehicle"], ["é"]],
      ),
    ).toEqual([["automobile", "vehicle"], ["e"]])
  })
  it("gives an empty list for each word when the answer is wrong", () => {
    expect(cleanRelated(["a", "b"], null)).toEqual([[], []])
    expect(cleanRelated(["a", "b"], [["x"]])).toEqual([["x"], []])
  })
})

describe("a long or pasted query", () => {
  it("reads only the first words, so a pasted paragraph stays quick", () => {
    const docs = Array.from({ length: 300 }, (_, i) =>
      doc(`e${i}`, `the history of rome part ${i}`, {
        notes: "emperors senate legions republic empire caesar augustus",
      }),
    )
    const pasted = `history of rome ${"lorem ipsum dolor sit amet ".repeat(200)}`
    const started = performance.now()
    const found = rankEpisodes(pasted, docs, 5)
    expect(performance.now() - started).toBeLessThan(1000)
    // Only the first eight words are read, and with three of those words found it still matches.
    expect(queryWords(pasted)).toHaveLength(8)
    expect(found).toHaveLength(0)
    expect(rankEpisodes("history of rome", docs, 5)).toHaveLength(5)
  })
})

describe("tokens, cut without the slow way of normalize", () => {
  const PARTS = [
    "a",
    "Z",
    "9",
    " ",
    ".",
    "-",
    "_",
    "'",
    "`",
    "’",
    "‘",
    "é",
    "e\u0301",
    "Ñ",
    "İ",
    "ß",
    "æ",
    "–",
    "—",
    "\u00a0",
    "…",
    "“",
    "日本",
    "한",
    "🎧",
    "½",
    "٣",
    "\n",
    "&",
  ]
  /** Always the same numbers, so that a fault can be found again. */
  function numbers(seed: number) {
    let last = seed
    return (below: number) => {
      last = (last * 16807) % 2147483647
      return last % below
    }
  }

  it("gives the same words as normalize, whatever the text", () => {
    const next = numbers(7)
    for (let round = 0; round < 4000; round++) {
      const text = Array.from(
        { length: 1 + next(12) },
        () => PARTS[next(PARTS.length)],
      ).join("")
      expect(tokens(text), JSON.stringify(text)).toEqual(
        normalize(text).split(" ").filter(Boolean),
      )
    }
  })
})
