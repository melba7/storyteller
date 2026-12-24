// LOFI-FORK: which book the Continue card shows, and what it says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { continueCard, shownProgress, tileLine } from "./continueCard"

// The real API pulls in React Native, which cannot load outside the app.
vi.mock("@/store/localApi", () => ({ localApi: {} }))

type Book = Parameters<typeof continueCard>[0][number]

function book({
  uuid = "a",
  at,
  usedAt = 1,
  status = "Reading",
  downloaded = [],
}: {
  uuid?: string
  at?: number
  usedAt?: number
  status?: string
  downloaded?: ("ebook" | "audiobook" | "readaloud")[]
}): Book {
  const format = (name: "ebook" | "audiobook" | "readaloud") => ({
    downloadStatus: downloaded.includes(name) ? "DOWNLOADED" : "NONE",
  })
  return {
    uuid,
    status: { name: status },
    position:
      at === undefined
        ? null
        : {
            locator: { locations: { totalProgression: at } },
            timestamp: usedAt,
          },
    ebook: format("ebook"),
    audiobook: format("audiobook"),
    readaloud: format("readaloud"),
  } as unknown as Book
}

describe("continueCard", () => {
  it("has no card without a book on the phone", () => {
    expect(continueCard([])).toBeNull()
    expect(continueCard([book({})])).toBeNull()
  })

  it("takes the first book that is on the phone", () => {
    const books = [
      book({ uuid: "a" }),
      book({ uuid: "b", downloaded: ["ebook"] }),
      book({ uuid: "c", downloaded: ["audiobook"] }),
    ]
    expect(continueCard(books)?.book.uuid).toBe("b")
  })

  it("takes the book that was used last, also when nobody marked it as Reading", () => {
    // One that the reader has put back under "To read", or that its server hasn't marked yet.
    const books = [
      book({ uuid: "a", at: 0.6, usedAt: 5, downloaded: ["audiobook"] }),
      book({
        uuid: "b",
        at: 0.002,
        usedAt: 9,
        status: "To read",
        downloaded: ["ebook"],
      }),
      book({ uuid: "c", at: 0.3, usedAt: 7, downloaded: ["ebook"] }),
    ]
    expect(continueCard(books)?.book.uuid).toBe("b")
  })

  it("leaves out a book that is read, and one that was only opened", () => {
    const downloaded = ["ebook" as const]
    expect(
      continueCard([
        book({ at: 0.99, status: "Read", downloaded }),
        book({ at: 0, status: "To read", downloaded }),
        book({ status: "To read", downloaded }),
      ]),
    ).toBeNull()
  })

  it("listens and reads a readaloud as a readaloud", () => {
    expect(continueCard([book({ downloaded: ["readaloud"] })])).toMatchObject({
      kind: "Readaloud",
      listen: "readaloud",
      read: "readaloud",
    })
  })

  it("only listens to an audiobook", () => {
    expect(continueCard([book({ downloaded: ["audiobook"] })])).toMatchObject({
      kind: "Audiobook",
      listen: "audiobook",
      read: null,
    })
  })

  it("only reads an ebook", () => {
    expect(continueCard([book({ downloaded: ["ebook"] })])).toMatchObject({
      kind: "Ebook",
      listen: null,
      read: "ebook",
    })
  })

  it("listens and reads when both halves are there", () => {
    expect(
      continueCard([book({ downloaded: ["ebook", "audiobook"] })]),
    ).toMatchObject({ kind: "Audiobook", listen: "audiobook", read: "ebook" })
  })
})

describe("shownProgress", () => {
  it("is nothing for a book with no place or at its start", () => {
    expect(shownProgress(book({}))).toBeNull()
    expect(shownProgress(book({ at: 0 }))).toBeNull()
    expect(shownProgress(book({ at: 0.004 }))).toBeNull()
  })

  it("is nothing for a book that is read, wherever it was left", () => {
    expect(shownProgress(book({ at: 0.02, status: "Read" }))).toBeNull()
  })

  it("is the bar and its line once the book is begun", () => {
    expect(shownProgress(book({ at: 0.35 }))).toEqual({
      fraction: 0.35,
      line: "35%",
    })
  })
})

describe("tileLine", () => {
  const nbsp = "\u00a0"

  it("shortens the time and lets it wrap only after the dot", () => {
    expect(tileLine("35% · 6 hr 2 min left")).toBe(
      `35%${nbsp}· 6h${nbsp}2m${nbsp}left`,
    )
    expect(tileLine("50% · 2 hr 0 min left")).toBe(`50%${nbsp}· 2h${nbsp}left`)
    expect(tileLine("75% · 10 min left")).toBe(`75%${nbsp}· 10m${nbsp}left`)
    expect(tileLine("99% · under 1 min left")).toBe(
      `99%${nbsp}· under${nbsp}1m${nbsp}left`,
    )
    expect(tileLine("35%")).toBe("35%")
  })
})
