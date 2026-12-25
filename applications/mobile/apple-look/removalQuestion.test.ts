import { describe, expect, it } from "vitest"

import { removalQuestion, removalTakesBook } from "./removalQuestion"

type Book = Parameters<typeof removalQuestion>[0]

const book = (over: Partial<Book>) =>
  ({
    title: "Treasure Island",
    serverUuid: null,
    ebook: null,
    audiobook: null,
    readaloud: null,
    ...over,
  }) as Book

const downloaded = { downloadStatus: "DOWNLOADED" } as Book["ebook"]

describe("removing a book's files", () => {
  it("deletes a book that is only on the phone", () => {
    const imported = book({ ebook: downloaded })
    expect(removalTakesBook(imported, "ebook")).toBe(true)
    expect(removalQuestion(imported, "ebook").title).toBe(
      "Delete “Treasure Island”?",
    )
  })

  it("keeps the book while another part of it is on the phone", () => {
    const both = book({
      ebook: downloaded,
      audiobook: downloaded as unknown as Book["audiobook"],
    })
    expect(removalTakesBook(both, "ebook")).toBe(false)
    expect(removalQuestion(both, "ebook")).toEqual({
      title: "Remove Download?",
      message:
        "The ebook’s files go from this phone. The book stays in your library.",
      action: "Remove",
    })
  })

  it("only removes the files of a book that a server has", () => {
    const synced = book({
      serverUuid: "server" as Book["serverUuid"],
      ebook: downloaded,
    })
    expect(removalTakesBook(synced, "ebook")).toBe(false)
  })
})
