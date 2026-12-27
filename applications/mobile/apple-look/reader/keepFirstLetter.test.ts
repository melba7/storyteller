// LOFI-FORK: the letter that a page of the reader keeps when the page only gets higher or lower
// (modules/readium/ios/LofiReaderPage.swift), tried on a made-up chapter (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { LETTERS, openChapter } from "./chapterInPages"

describe("a page that only gets higher or lower", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("goes on beginning with the letter it began with, also right after a turn", () => {
    const chapter = openChapter("scrollToId", "21")
    expect(chapter.grow(() => true)).toEqual([20])
    chapter.turn()
    expect(chapter.grow(() => true)).toEqual([22])
    // The hand rests while the page has only just been turned.
    chapter.toPage(12)
    expect(chapter.grow(() => true)).toEqual([24])
    expect(chapter.first()).toBe(1200)
  })

  it("stays there, and that letter is the place from then on", () => {
    // It went to the last sentence again, which was not on the page any more.
    const chapter = openChapter("scrollToId", "21")
    chapter.grow(() => {
      chapter.toPage(9)
      return true
    })
    expect(chapter.first()).toBe(900)
    chapter.fold(110)
    expect(chapter.shows(1000)).toBe(true)
  })

  it("asks for the same letter until the reader turns the page", () => {
    // Where the letter could not become the first one, each change went a page back.
    const chapter = openChapter("scrollToId", "21")
    const lower = () => {
      chapter.putSpace(50)
      return true
    }
    expect(chapter.grow(lower)).toEqual([20])
    expect(chapter.grow(lower)).toEqual([20])
    chapter.turn()
    expect(chapter.grow(lower)).toEqual([21])
  })

  it("begins anew with the page the app went to in the second after a change", () => {
    // The voice had gone on to the next page, and the next change led back to the one before.
    const chapter = openChapter("scrollToId", "21")
    chapter.grow(() => true, false)
    chapter.readium.scrollToId("23")
    vi.runAllTimers()
    expect(chapter.first()).toBe(1100)
    expect(chapter.grow(() => true)).toEqual([22])
  })

  it("stays when the app sends it there once more later", () => {
    const chapter = openChapter("scrollToPosition", "0.5")
    chapter.grow(() => {
      chapter.putPictureBefore(500)
      chapter.toPage(11)
      return true
    })
    chapter.readium.scrollToPosition("0.5")
    vi.runAllTimers()
    expect(chapter.first()).toBe(1100)
  })

  it("stays on a page that is only a picture", () => {
    // The next words are on the page after it.
    const chapter = openChapter("scrollToId", "21")
    chapter.putPictureBefore(1200)
    chapter.turn()
    chapter.turn()
    const before = chapter.part()
    expect(chapter.grow(() => true)).toEqual([24])
    expect(chapter.first()).toBe(1200)
    chapter.readium.scrollToPosition(before)
    vi.runAllTimers()
    expect(chapter.first()).toBe(1200)
  })

  it("follows the sentence that is read aloud to the next page", () => {
    const chapter = openChapter("scrollToId", "21")
    chapter.readAloud()
    chapter.grow(() => {
      chapter.toPage(9)
      return true
    })
    expect(chapter.shows(21 * LETTERS)).toBe(true)
  })

  it("begins anew with the page it followed the voice to", () => {
    const chapter = openChapter("scrollToId", "21")
    chapter.readAloud()
    chapter.grow(() => {
      chapter.putPictureBefore(21 * LETTERS)
      return true
    })
    expect(chapter.first()).toBe(1100)
    expect(chapter.grow(() => true)).toEqual([21])
  })

  it("begins anew when the words get another size", () => {
    const chapter = openChapter("scrollToId", "21")
    chapter.putPictureBefore(21 * LETTERS)
    chapter.wordsGrow()
    expect(chapter.first()).toBe(1100)
    expect(chapter.grow(() => true)).toEqual([21])
  })

  it("goes to the place where the first line cannot be kept", () => {
    const chapter = openChapter("scrollToId", "21")
    chapter.grow(() => {
      chapter.toPage(9)
      return false
    })
    expect(chapter.shows(21 * LETTERS)).toBe(true)
  })

  it("forgets the letter when the phone folds or turns", () => {
    const chapter = openChapter("scrollToId", "21")
    chapter.fold(230, false)
    expect(chapter.grow(() => false)).toEqual([null])
    expect(chapter.shows(21 * LETTERS)).toBe(true)
  })
})
