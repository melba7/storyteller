// LOFI-FORK: what the tab bar's one mini player shows, and in which shape (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type MiniBook,
  firstWidth,
  miniForm,
  miniNow,
  sameMini,
} from "./miniRules"

const book: MiniBook = { uuid: "a", format: "readaloud" }
const other: MiniBook = { uuid: "b", format: "audiobook" }

describe("what the mini player shows", () => {
  it("shows what was played last, book or episode", () => {
    const both = { book, remembered: book, hasEpisode: true }
    expect(miniNow({ ...both, last: "book" })).toEqual({
      ...book,
      kind: "book",
      open: true,
    })
    expect(miniNow({ ...both, last: "episode" })).toEqual({ kind: "episode" })
  })

  it("shows the other one when the last one is gone", () => {
    expect(
      miniNow({
        last: "book",
        book: null,
        remembered: null,
        hasEpisode: true,
      }),
    ).toEqual({ kind: "episode" })
    expect(
      miniNow({
        last: "episode",
        book,
        remembered: null,
        hasEpisode: false,
      }),
    ).toMatchObject({ kind: "book", uuid: "a" })
  })

  it("shows the book that played last also after a restart, not open yet", () => {
    expect(
      miniNow({
        last: "book",
        book: null,
        remembered: other,
        hasEpisode: true,
      }),
    ).toEqual({ ...other, kind: "book", open: false })
  })

  it("before anything played, an opened book stands before a remembered episode", () => {
    const start = { last: null, remembered: null, hasEpisode: true }
    expect(miniNow({ ...start, book })).toMatchObject({ kind: "book" })
    expect(miniNow({ ...start, book: null })).toEqual({ kind: "episode" })
    expect(miniNow({ ...start, book: null, hasEpisode: false })).toBeNull()
  })

  it("draws again only for another book, format or kind", () => {
    const now = { ...book, kind: "book", open: true } as const
    expect(sameMini(now, { ...now })).toBe(true)
    expect(sameMini(now, { ...now, open: false })).toBe(false)
    expect(sameMini(now, { ...now, uuid: "b" })).toBe(false)
    expect(sameMini(now, { kind: "episode" })).toBe(false)
    expect(sameMini({ kind: "episode" }, { kind: "episode" })).toBe(true)
    expect(sameMini(null, null)).toBe(true)
    expect(sameMini(null, now)).toBe(false)
  })
})

describe("the mini player's shape", () => {
  it("is long only on an open iPhone Duo with the bars at the side", () => {
    // Closed, open and upright, shrunk, and open: the widths iOS gives it on Mo's phone.
    expect(miniForm(290, false)).toBe("short")
    expect(miniForm(400.5, false)).toBe("short")
    expect(miniForm(277, true)).toBe("shrunk")
    expect(miniForm(690, false)).toBe("long")
    expect(miniForm(690, true)).toBe("long")
  })

  it("starts in the shape it will have", () => {
    expect(firstWidth(951)).toBe(690)
    expect(miniForm(firstWidth(466), false)).toBe("short")
    expect(miniForm(firstWidth(669), false)).toBe("short")
    expect(miniForm(firstWidth(951), false)).toBe("long")
  })
})
