// LOFI-FORK: the day's log as entries one can read (see FORK.md).
import { describe, expect, it } from "vitest"

import { logEntries } from "./logEntries"

describe("logEntries", () => {
  it("reads time, level and words, the newest first", () => {
    const log = [
      "7:12:40 AM | ERROR : Could not reach the book server. ",
      "7:14:12 AM | WARN : The server answered after 2 tries. ",
      "",
    ].join("\n")
    expect(logEntries(log)).toEqual([
      {
        key: 1,
        time: "7:14:12 AM",
        level: "Warning",
        words: "The server answered after 2 tries.",
        detail: null,
      },
      {
        key: 0,
        time: "7:12:40 AM",
        level: "Error",
        words: "Could not reach the book server.",
        detail: null,
      },
    ])
  })

  it("keeps the lines of one error together, the ones after its sentence folded", () => {
    const log =
      "19:02:05 | PLAYER | ERROR : It stopped:\n  at line 4 | WARN\n\n19:02:06 | INFO : On again"
    expect(
      logEntries(log).map(({ level, words, detail }) => [level, words, detail]),
    ).toEqual([
      ["Info", "On again", null],
      ["Error", "It stopped:", "  at line 4 | WARN"],
    ])
  })

  it("makes one entry of an error that was noted down in two forms", () => {
    // The store's listeners write where it was raised, then the error itself.
    const raised = [
      "10:46:44 AM | ERROR : ",
      "{",
      '  "raisedBy": "effect"',
      "}",
      "",
      "10:46:44 AM | ERROR : It is not an EPUB. ",
    ].join("\n")
    expect(logEntries(raised)).toEqual([
      {
        key: 0,
        time: "10:46:44 AM",
        level: "Error",
        words: "It is not an EPUB.",
        detail: '{\n  "raisedBy": "effect"\n}',
      },
    ])
    // Others write what failed, then why.
    const failed =
      "9:41:00 AM | ERROR : The book did not start to play \n9:41:00 AM | ERROR : No such file "
    expect(logEntries(failed)).toMatchObject([
      { words: "The book did not start to play", detail: "No such file" },
    ])
    const asked =
      '9:41:00 AM | ERROR : select "uuid" from "book" \n9:41:00 AM | ERROR : no such table: book '
    expect(logEntries(asked)).toMatchObject([
      {
        words: "no such table: book",
        detail: 'select "uuid" from "book"',
      },
    ])
  })

  it("does not make one entry of two errors", () => {
    const line = (time: string, words: string) => `${time} | ERROR : ${words} `
    const log = [
      line("9:41:00 AM", "The book did not start to play"),
      line("9:41:00 AM", "No such file"),
      line("9:41:00 AM", "The book did not start to play"),
      line("9:41:00 AM", "No such file"),
      line("9:41:07 AM", "Could not reach the book server."),
    ].join("\n")
    expect(logEntries(log).map(({ words }) => words)).toEqual([
      "Could not reach the book server.",
      "The book did not start to play",
      "The book did not start to play",
    ])
  })

  it("does not say the same words twice, and has words for an error without any", () => {
    const twice =
      "9:41:00 AM | ERROR : No such file \n9:41:00 AM | ERROR : No such file "
    expect(logEntries(twice)).toMatchObject([
      { words: "No such file", detail: null },
    ])
    expect(
      logEntries('9:41:00 AM | ERROR : \n{\n  "code": 5\n}'),
    ).toMatchObject([
      { words: "An error without words.", detail: '{\n  "code": 5\n}' },
    ])
  })

  it("takes no words of an error for a program's", () => {
    for (const words of [
      "[Error: Network request failed]",
      "update failed: the server is gone",
    ])
      expect(logEntries(`9:41:00 AM | ERROR : ${words} `)).toMatchObject([
        { words, detail: null },
      ])
  })

  it("shows what it cannot read as it is", () => {
    expect(logEntries("half a line\nand more")).toEqual([
      {
        key: 0,
        time: null,
        level: null,
        words: "half a line",
        detail: "and more",
      },
    ])
    expect(logEntries("\n")).toEqual([])
  })
})
