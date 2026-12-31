// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
import { describe, expect, it } from "vitest"

import { stripHtml } from "./episodeRowLook"
import { queryWords, relatedMatcher, tokens, wordMatcher } from "./fuzzySearch"
import {
  type WordIndex,
  addEpisode,
  addNotes,
  emptyIndex,
  rankEpisodes,
  scores,
} from "./wordIndex"

interface Episode {
  id: string
  title: string
  showTitle: string
  notes: string
}

const episode = (
  id: string,
  title: string,
  extra: { showTitle?: string; notes?: string } = {},
): Episode => ({ id, title, showTitle: "", notes: "", ...extra })

function indexOf(...episodes: Episode[]): WordIndex {
  const index = emptyIndex()
  for (const one of episodes) addNotes(index, addEpisode(index, one), one.notes)
  return index
}

describe("rankEpisodes", () => {
  it("finds a word with a typo", () => {
    const index = indexOf(
      episode("a", "The Elephant in the Room"),
      episode("b", "Cars"),
    )
    expect(rankEpisodes("elefant", index)).toEqual(["a"])
  })
  it("finds words in any order and by a short start", () => {
    expect(
      rankEpisodes("race space", indexOf(episode("a", "The Space Race"))),
    ).toEqual(["a"])
    expect(
      rankEpisodes("econ", indexOf(episode("a", "Economics Explained"))),
    ).toEqual(["a"])
  })
  it("matches a one-letter last word only as a start", () => {
    const index = indexOf(episode("a", "Space Race"), episode("b", "Moon Base"))
    expect(rankEpisodes("space r", index)).toEqual(["a"])
    expect(rankEpisodes("s race", index)).toEqual([])
  })
  it("reads the show's name too", () => {
    const index = indexOf(
      episode("a", "Election night", { showTitle: "The Daily" }),
    )
    expect(rankEpisodes("daily election", index)).toEqual(["a"])
  })
  it("puts a title hit above a notes-only hit", () => {
    const index = indexOf(
      episode("notes", "Other", { notes: "all about rockets" }),
      episode("title", "Rockets"),
    )
    expect(rankEpisodes("rockets", index)).toEqual(["title", "notes"])
  })
  it("puts an exact word above a typo", () => {
    const index = indexOf(episode("typo", "Rockts"), episode("ok", "Rockets"))
    expect(rankEpisodes("rockets", index)).toEqual(["ok", "typo"])
  })
  it("puts the whole phrase above scattered words", () => {
    const index = indexOf(
      episode("scattered", "Space and the Race"),
      episode("phrase", "Space Race"),
    )
    expect(rankEpisodes("space race", index)).toEqual(["phrase", "scattered"])
  })
  it("keeps equally good ones in the order in which they were added", () => {
    const index = indexOf(
      episode("d", "Moon"),
      episode("a", "Moon"),
      episode("better", "Moon moon", { showTitle: "Moon" }),
      episode("b", "Moon"),
    )
    expect(rankEpisodes("moon", index)).toEqual(["d", "a", "better", "b"])
  })
  it("returns nothing for blank input and keeps to the limit", () => {
    const index = indexOf(episode("a", "Moon"), episode("b", "Moon base"))
    expect(rankEpisodes("   ", index)).toEqual([])
    expect(rankEpisodes("!!", index)).toEqual([])
    expect(rankEpisodes("moon", index, 1)).toHaveLength(1)
  })
  it("ignores HTML tags in the notes", () => {
    const index = indexOf(
      episode("a", "Other", { notes: "<p>a <strong>bold</strong> idea</p>" }),
    )
    expect(rankEpisodes("strong", index)).toEqual([])
    expect(rankEpisodes("bold", index)).toEqual(["a"])
  })
  it("needs every word of a short query", () => {
    expect(
      rankEpisodes("moon mars", indexOf(episode("a", "Moon base"))),
    ).toEqual([])
  })
  it("lets a long query miss one word, ranked below a full match", () => {
    const index = indexOf(
      episode("miss", "Moon base landing"),
      episode("full", "Moon base landing plans"),
    )
    expect(rankEpisodes("moon base landing plans", index)).toEqual([
      "full",
      "miss",
    ])
    expect(
      rankEpisodes(
        "moon base landing plans",
        indexOf(episode("x", "Moon base")),
      ),
    ).toEqual([])
  })
  it("matches related words, but below a direct match", () => {
    const index = indexOf(
      episode("a", "The automobile"),
      episode("b", "The car"),
    )
    expect(rankEpisodes("car", index)).toEqual(["b"])
    expect(rankEpisodes("car", index, 10, [["automobile"]])).toEqual(["b", "a"])
  })
  it("finds what was added after the same words were typed before", () => {
    const index = indexOf(episode("a", "Moon"))
    expect(rankEpisodes("lunar", index)).toEqual([])
    addNotes(index, 0, "A lunar camp")
    expect(rankEpisodes("lunar", index)).toEqual(["a"])
    addEpisode(index, episode("b", "Lunar base"))
    expect(rankEpisodes("lunar", index)).toEqual(["b", "a"])
    addNotes(index, addEpisode(index, episode("c", "Mars")), "A lunar camp")
    expect(rankEpisodes("lunar", index)).toEqual(["b", "a", "c"])
  })
  it("ranks thousands of episodes quickly", () => {
    const filler = Array.from({ length: 150 }, (_, i) => `word${i}`).join(" ")
    const index = indexOf(
      ...Array.from({ length: 3000 }, (_, i) =>
        episode(`e${i}`, `Episode ${i}`, { showTitle: "Show", notes: filler }),
      ),
    )
    const start = performance.now()
    expect(rankEpisodes("episode word12 shw", index)).toHaveLength(100)
    expect(performance.now() - start).toBeLessThan(100)
  })
  it("reads only the first words, so a pasted paragraph stays quick", () => {
    const index = indexOf(
      ...Array.from({ length: 300 }, (_, i) =>
        episode(`e${i}`, `the history of rome part ${i}`, {
          notes: "emperors senate legions republic empire caesar augustus",
        }),
      ),
    )
    const pasted = `history of rome ${"lorem ipsum dolor sit amet ".repeat(200)}`
    const started = performance.now()
    const found = rankEpisodes(pasted, index, 5)
    expect(performance.now() - started).toBeLessThan(1000)
    // Only the first eight words are read, and with three of those words found it still matches.
    expect(queryWords(pasted)).toHaveLength(8)
    expect(found).toHaveLength(0)
    expect(rankEpisodes("history of rome", index, 5)).toHaveLength(5)
  })
})

/** The rules once more, for one episode at a time and for each of its words, as they read. */
function plainScore(
  query: readonly string[],
  one: Episode,
  related: readonly (readonly string[])[],
): number {
  const fields = [
    { words: tokens(one.title), weight: 3 },
    { words: tokens(one.showTitle), weight: 2 },
    { words: tokens(stripHtml(one.notes)), weight: 1 },
  ]
  const best = (words: string[], match: (word: string) => number) =>
    Math.max(0, ...words.map(match))
  let total = 0
  let misses = 0
  let allInTitle = true
  query.forEach((typed, i) => {
    const values = fields.map(({ words, weight }) => {
      const direct = best(words, wordMatcher(typed, i === query.length - 1))
      return (
        Math.max(direct, best(words, relatedMatcher(related[i] ?? []))) * weight
      )
    })
    const score = Math.max(...values)
    if (score === 0) misses++
    if (values[0] === 0) allInTitle = false
    total += score
  })
  if (misses > (query.length >= 3 ? 1 : 0) || misses === query.length) return 0
  if (misses > 0) total *= 0.5
  if (tokens(one.title).join(" ").includes(query.join(" "))) total += 2
  if (allInTitle) total += 1
  return total
}

describe("scores", () => {
  /** Always the same numbers, so that a fault can be found again. */
  function numbers(seed: number) {
    let last = seed
    return (below: number) => {
      last = (last * 16807) % 2147483647
      return last % below
    }
  }

  it("are what the rules say of each episode by itself, whatever is typed", () => {
    const next = numbers(11)
    const WORDS =
      "moon moons base space spaceship race racing car cars automobile art smart start economy economics econ the then there a an of election elections daily night planet planets rocket rockets rockts".split(
        " ",
      )
    const some = (most: number) =>
      Array.from({ length: next(most + 1) }, () => WORDS[next(WORDS.length)]!)
    const cut = (word: string) => {
      const at = 1 + next(word.length)
      const how = next(5)
      if (how === 0) return word.slice(0, at)
      if (how === 1) return word.slice(1)
      if (how === 2) return word.slice(0, at - 1) + word.slice(at)
      if (how === 3) return `${word.slice(0, at)}x${word.slice(at)}`
      return word
    }
    const episodes = Array.from({ length: 60 }, (_, i) =>
      episode(`e${i}`, some(5).join(" "), {
        showTitle: some(2).join(" "),
        notes: some(12).join(" "),
      }),
    )
    const index = indexOf(...episodes)
    let found = 0
    for (let round = 0; round < 400; round++) {
      const query = queryWords([...some(4), "moon"].map(cut).join(" "))
      const related = query.map(() => some(2))
      const all = [...scores(query, index, related)]
      const plain = episodes.map((one) => plainScore(query, one, related))
      expect(all, query.join(" ")).toEqual(plain)
      found += all.filter((score) => score > 0).length
    }
    expect(found).toBeGreaterThan(2000)
  })
})
