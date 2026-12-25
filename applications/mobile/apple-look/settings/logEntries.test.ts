// LOFI-FORK: the day's log as entries one can read (see FORK.md).
import { describe, expect, it } from "vitest"

import { logEntries } from "./logEntries"

describe("logEntries", () => {
  it("reads time, level and words, the newest first", () => {
    const log = [
      "7:12:40 AM | ERROR : Could not reach the book server.",
      "7:14:12 AM | WARN : The server answered after 2 tries.",
      "",
    ].join("\n")
    expect(logEntries(log)).toEqual([
      {
        key: 1,
        time: "7:14:12 AM",
        level: "Warning",
        words: "The server answered after 2 tries.",
      },
      {
        key: 0,
        time: "7:12:40 AM",
        level: "Error",
        words: "Could not reach the book server.",
      },
    ])
  })

  it("keeps the lines of one error together", () => {
    const log =
      "19:02:05 | PLAYER | ERROR : It stopped:\n  at line 4 | WARN\n\n19:02:06 | INFO : On again"
    expect(logEntries(log).map(({ level, words }) => [level, words])).toEqual([
      ["Info", "On again"],
      ["Error", "It stopped:\n  at line 4 | WARN"],
    ])
  })

  it("shows what it cannot read as it is", () => {
    expect(logEntries("half a line\nand more")).toEqual([
      { key: 0, time: null, level: null, words: "half a line\nand more" },
    ])
    expect(logEntries("\n")).toEqual([])
  })
})
