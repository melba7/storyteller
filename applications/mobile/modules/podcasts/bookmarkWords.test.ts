// LOFI-FORK: the podcasts section's bookmarks (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { fillWords, wordsAt } from "./bookmarkWords"

const line = (start: number, end: number, text: string) => ({
  start,
  end,
  text,
})

const lines = [
  line(0, 4, "The boat was due on Tuesday."),
  line(5, 9, "Nobody said so out loud until Thursday."),
  line(40, 44, "I counted the tins."),
  line(44.5, 49, "And then I counted them again."),
  line(49.5, 53, "There were ninety."),
]

describe("the words at a place", () => {
  it("are what was said just before it and at it", () => {
    expect(wordsAt(lines, 47)).toBe(
      "I counted the tins. And then I counted them again.",
    )
  })

  it("leave out what was said long before", () => {
    expect(wordsAt(lines, 57)).toBe(
      "And then I counted them again. There were ninety.",
    )
  })

  it("are none where nobody speaks", () => {
    expect(wordsAt(lines, 30)).toBe("")
    expect(wordsAt([], 30)).toBe("")
  })

  it("stay short: the first lines go", () => {
    const long = Array.from({ length: 10 }, (_, n) =>
      line(n, n + 1, `${n} ${"word ".repeat(12)}end.`),
    )
    const words = wordsAt(long, 9.5)
    expect(words.length).toBeLessThanOrEqual(300)
    expect(
      words.endsWith(
        "9 word word word word word word word word word word word word end.",
      ),
    ).toBe(true)
    expect(words.startsWith("0 ")).toBe(false)
  })
})

describe("filling in the words", () => {
  const mark = (id: string, episodeId: string, positionSeconds: number) => ({
    id,
    episodeId,
    positionSeconds,
  })

  function setup(
    marks: ReturnType<typeof mark>[],
    transcripts: Record<string, { lines: typeof lines; finished: boolean }>,
  ) {
    const save = vi.fn((_id: string, _words: string) => Promise.resolve())
    const transcript = vi.fn((id: string) =>
      Promise.resolve(transcripts[id] ?? null),
    )
    return {
      save,
      transcript,
      run: () =>
        fillWords({ wordless: () => Promise.resolve(marks), transcript, save }),
    }
  }

  it("saves the words of every bookmark, reading a transcript once", async () => {
    const { run, save, transcript } = setup(
      [mark("a", "e1", 47), mark("b", "e1", 6), mark("c", "e1", 30)],
      { e1: { lines, finished: true } },
    )
    expect(await run()).toBe(3)
    expect(transcript).toHaveBeenCalledTimes(1)
    expect(save.mock.calls).toEqual([
      ["a", "I counted the tins. And then I counted them again."],
      [
        "b",
        "The boat was due on Tuesday. Nobody said so out loud until Thursday.",
      ],
      // Looked for and none: nobody speaks there, so it is not looked for again.
      ["c", ""],
    ])
  })

  it("leaves a bookmark whose transcript is not there, or not that far yet", async () => {
    const { run, save } = setup(
      [mark("a", "e1", 47), mark("b", "e2", 53), mark("c", "e3", 47)],
      {
        e2: { lines, finished: false },
        e3: { lines, finished: false },
      },
    )
    expect(await run()).toBe(1)
    expect(save.mock.calls).toEqual([
      ["c", "I counted the tins. And then I counted them again."],
    ])
  })

  it("keeps waiting when the whole transcript has no line: it may be made again", async () => {
    const { run, save } = setup([mark("a", "e1", 47)], {
      e1: { lines: [], finished: true },
    })
    expect(await run()).toBe(0)
    expect(save).not.toHaveBeenCalled()
  })
})
