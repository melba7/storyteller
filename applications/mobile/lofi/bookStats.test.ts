// LOFI-FORK: tests for the Books section's listening stats (see FORK.md).
import { describe, expect, it } from "vitest"

import { booksByTime, readBookStats } from "./bookStats"

describe("what Swift sends", () => {
  it("is read as it is", () => {
    expect(
      readBookStats({
        listened: 100,
        savedBySpeed: 20,
        days: { "2026-12-22": 100 },
        books: { lamp: 60, salt: 40 },
      }),
    ).toEqual({
      listened: 100,
      savedBySpeed: 20,
      days: { "2026-12-22": 100 },
      books: { lamp: 60, salt: 40 },
    })
  })

  it("is nothing listened when it is missing or no stats", () => {
    const nothing = { listened: 0, savedBySpeed: 0, days: {}, books: {} }
    expect(readBookStats(undefined)).toEqual(nothing)
    expect(readBookStats("a page")).toEqual(nothing)
    expect(readBookStats({ books: [1, 2] })).toEqual(nothing)
  })

  it("leaves out times that are no times", () => {
    expect(
      readBookStats({
        books: { lamp: 60, salt: -4, ice: Number.NaN, tar: "9" },
      }).books,
    ).toEqual({ lamp: 60 })
  })
})

describe("the time per book", () => {
  const library = [
    { uuid: "lamp", title: "The Lamp at Gull Point" },
    { uuid: "salt", title: "The Salt Road" },
    { uuid: "ice", title: "Ice" },
  ]

  it("starts with the book listened to the longest, without books never heard", () => {
    expect(booksByTime({ lamp: 60, salt: 400 }, library)).toEqual({
      rows: [
        { book: library[1], seconds: 400 },
        { book: library[0], seconds: 60 },
      ],
      gone: 0,
    })
  })

  it("puts books of the same time in the order of their titles", () => {
    expect(
      booksByTime({ salt: 60, lamp: 60, ice: 60 }, library).rows.map(
        (row) => row.book.title,
      ),
    ).toEqual(["Ice", "The Lamp at Gull Point", "The Salt Road"])
  })

  it("adds up the books that have left the library", () => {
    expect(booksByTime({ lamp: 60, a: 5, b: 7 }, library)).toEqual({
      rows: [{ book: library[0], seconds: 60 }],
      gone: 12,
    })
  })
})
