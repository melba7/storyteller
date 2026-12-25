// LOFI-FORK: tests for the times in an episode's notes (see FORK.md).
import { describe, expect, it } from "vitest"

import { notesParagraphs } from "./notesTimes"

const HOUR = 3600

/** The times found in the notes, in seconds. */
const times = (notes: string, duration: number | null = HOUR) =>
  notesParagraphs(notes, duration)
    .flat()
    .flatMap((piece) => (piece.type === "time" ? [piece.seconds] : []))

/** The notes put together again. */
const together = (notes: string) =>
  notesParagraphs(notes, HOUR)
    .map((pieces) => pieces.map(({ text }) => text).join(""))
    .join("\n\n")

describe("a time in an episode's notes", () => {
  it.each([
    ["at the start of a line", "0:00 Hello\n12:34 The storm", [0, 754]],
    ["after a bullet", "• 01:05 The harbour", [65]],
    ["in brackets", "(00:12) Hello. The storm [10:00] and more", [12, 600]],
    ["at the end of a line", "The storm - 12:34\nThe rest: 20:00", [754, 1200]],
    ["with hours", "00:59:59 The end", [3599]],
  ])("is a place to play from: %s", (_name, notes, seconds) => {
    expect(times(notes)).toEqual(seconds)
  })

  it.each([
    ["a time of day in a sentence", "We are live on Friday at 7:30 again."],
    ["a time of day at the start", "7:30 pm: doors open"],
    ["a verse", "He read John 3:16 aloud"],
    ["a score with too many seconds", "1:75 is no time"],
    ["a longer number", "12:34:56:78 and 2026-12-25 10:20"],
    ["a place after the episode's end", "59:00 Bonus"],
  ])("is not: %s", (_name, notes) => {
    expect(times(notes, 1800)).toEqual([])
  })

  it("counts in an episode whose length is not known", () => {
    expect(times("1:02:03 Late", null)).toEqual([3723])
  })

  it("is not looked for in a link, and not right after one", () => {
    const pieces = notesParagraphs(
      "[12:34 the storm](https://example.com/a) 20:00 later",
      HOUR,
    ).flat()
    expect(pieces.map(({ type }) => type)).toEqual(["link", "text"])
  })
})

describe("an episode's notes", () => {
  it("are paragraphs, and nothing of them is lost", () => {
    const notes = "One line\nits second\n\n12:34 The storm (20:00)\n\n\nEnd"
    expect(notesParagraphs(notes, HOUR)).toHaveLength(3)
    expect(together(notes)).toBe(
      "One line\nits second\n\n12:34 The storm (20:00)\n\nEnd",
    )
  })

  it("can be empty", () => {
    expect(notesParagraphs(" \n\n ", null)).toEqual([])
  })
})
