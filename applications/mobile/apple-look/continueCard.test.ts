// LOFI-FORK: which book the Continue card shows, and what it says (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import {
  begunBooks,
  continueCard,
  shownProgress,
  topOfHome,
} from "./continueCard"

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

  it("says how the book goes on, and the other way where the phone has both", () => {
    const picked = (...downloaded: ("ebook" | "audiobook" | "readaloud")[]) => {
      const { now, other } = continueCard([book({ downloaded })])!
      return [now, other]
    }
    const listen = { way: "listen", format: "audiobook" }
    const read = { way: "read", format: "ebook" }
    expect(picked("audiobook")).toEqual([listen, undefined])
    expect(picked("ebook")).toEqual([read, undefined])
    expect(picked("ebook", "audiobook")).toEqual([listen, read])
    expect(picked("readaloud")).toEqual([
      { way: "listen", format: "readaloud" },
      { way: "read", format: "readaloud" },
    ])
  })
})

describe("begunBooks", () => {
  it("has every book that is begun, the one used last first, on the phone or not", () => {
    const books = [
      book({ uuid: "a", at: 0.6, usedAt: 5 }),
      book({ uuid: "b", at: 0.2, usedAt: 9, downloaded: ["ebook"] }),
      book({ uuid: "c", at: 0.9, usedAt: 7, status: "Read" }),
      book({ uuid: "d", status: "To read" }),
      book({ uuid: "e", usedAt: 1 }),
    ]
    expect(begunBooks(books).map(({ uuid }) => uuid)).toEqual(["b", "a", "e"])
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

describe("the top of Books' Home", () => {
  const reading = ["a", "b", "c", "d", "e"].map((uuid, index) =>
    book({ uuid, at: 0.5, usedAt: 9 - index, downloaded: ["ebook"] }),
  )
  const names = (some: readonly Book[]) => some.map(({ uuid }) => uuid)

  it("has the next three of Currently Reading beside the card on the open phone", () => {
    const top = topOfHome(reading, reading, true)
    expect(top.card?.book.uuid).toBe("a")
    expect(names(top.beside)).toEqual(["b", "c", "d"])
    // They stand under the heading of that shelf, which is not drawn a second time.
    expect(top.shelf).toEqual([])
  })

  it("has the same books in the same order as a shelf on the closed one", () => {
    const closed = topOfHome(reading, reading, false)
    expect(closed.card?.book.uuid).toBe("a")
    expect(closed.beside).toEqual([])
    expect(names(closed.shelf)).toEqual(["b", "c", "d", "e"])
    const open = topOfHome(reading, reading, true)
    expect(names(closed.shelf).slice(0, 3)).toEqual(names(open.beside))
  })

  it("leaves a book that nobody marked as Reading out of that list", () => {
    const begun = book({
      uuid: "f",
      at: 0.2,
      usedAt: 8.5,
      status: "To read",
      downloaded: ["ebook"],
    })
    const top = topOfHome([...reading, begun], reading, true)
    expect(names(top.beside)).toEqual(["b", "c", "d"])
  })

  it("has fewer rows with fewer books, and none beside a card that is alone", () => {
    const two = reading.slice(0, 2)
    expect(names(topOfHome(two, two, true).beside)).toEqual(["b"])
    const one = reading.slice(0, 1)
    expect(topOfHome(one, one, true)).toMatchObject({ beside: [], shelf: [] })
  })

  it("keeps the shelf where there is no card to stand beside", () => {
    // Begun, but no longer on the phone.
    const away = [book({ uuid: "a", at: 0.5 }), book({ uuid: "b", at: 0.1 })]
    const top = topOfHome(away, away, true)
    expect(top.card).toBeNull()
    expect(top.beside).toEqual([])
    expect(names(top.shelf)).toEqual(["a", "b"])
  })
})
