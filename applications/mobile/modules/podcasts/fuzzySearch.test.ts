// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  allowedTypos,
  cleanRelated,
  editDistance,
  normalize,
  relatedMatcher,
  tokens,
  wordMatcher,
} from "./fuzzySearch"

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

describe("wordMatcher", () => {
  it("scores exact, prefix, typo and inside-a-word matches", () => {
    expect(wordMatcher("space", false)("space")).toBe(1)
    expect(wordMatcher("spa", false)("space")).toBe(0.9)
    expect(wordMatcher("spce", false)("space")).toBe(0.6)
    expect(wordMatcher("pace", false)("space")).toBe(0.5)
    expect(wordMatcher("zzzz", false)("space")).toBe(0)
  })
  it("lets only the last typed word match by a short prefix", () => {
    expect(wordMatcher("s", true)("space")).toBe(0.9)
    expect(wordMatcher("s", false)("space")).toBe(0)
    expect(wordMatcher("sp", false)("space")).toBe(0)
  })
  it("does not treat a short word as a typo of another", () => {
    expect(wordMatcher("cat", true)("car")).toBe(0)
  })
})

describe("relatedMatcher", () => {
  it("takes the same word or the start of one, for less than a typed word", () => {
    const near = relatedMatcher(["automobile", "van", "ox"])
    expect(near("automobile")).toBe(0.4)
    expect(near("automobiles")).toBeCloseTo(0.36)
    expect(near("vans")).toBeCloseTo(0.36)
    expect(near("oxen")).toBe(0)
    expect(near("mobile")).toBe(0)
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
