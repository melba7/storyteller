// LOFI-FORK: the scripts that keep the reader's place when the phone folds or turns
// (modules/readium/ios/LofiReaderPage.swift), run here on a made-up chapter (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { LETTERS, TEXTS, VIEW, openChapter, swift } from "./chapterInPages"

describe("the place in a book when the phone folds or turns", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("is kept by a script that Swift joins to the page's own so that both run", () => {
    const { styles } = openChapter()
    expect(styles.join()).toContain("--RS__colCount: 2")
  })

  it("is found when the app goes there before Readium has measured a page", () => {
    // The book opened at the start of its chapter, and that was kept as the place.
    expect(openChapter("scrollToId", "21").shows(21 * LETTERS)).toBe(true)
    const chapter = openChapter("scrollToPosition", "0.52")
    const letter = chapter.first()
    expect(letter).toBe(0.5 * TEXTS * LETTERS)
    chapter.fold(230)
    expect(chapter.shows(letter)).toBe(true)
  })

  it("is found when the page gets another size before Readium has measured it", () => {
    // The place called itself without end, and the book stayed at the start of its chapter.
    expect(openChapter("scrollToId", "21", "resized").shows(21 * LETTERS)).toBe(
      true,
    )
    const chapter = openChapter("scrollToPosition", "0.52", "resized")
    const letter = chapter.first()
    expect(letter).toBe(0.5 * TEXTS * LETTERS)
    chapter.turn()
    chapter.fold(230)
    expect(chapter.shows(letter + 100)).toBe(true)
  })

  it("is found when a finger has turned a page before Readium has measured one", () => {
    // The page it turned was the chapter's first one, which is not where the book was left.
    expect(openChapter("scrollToId", "21", "turned").shows(21 * LETTERS)).toBe(
      true,
    )
  })

  it("stays at the sentence the app went to", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    for (const width of [230, 160, 100, 230, 100]) {
      chapter.fold(width)
      expect(chapter.shows(21 * LETTERS), String(width)).toBe(true)
    }
  })

  it("is the same page again after a turn of the page, a fold and a fold back", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.turn()
    const letter = chapter.first()
    for (const width of [230, 160, 230]) {
      chapter.fold(width)
      expect(chapter.shows(letter), String(width)).toBe(true)
    }
    chapter.fold(100)
    expect(chapter.first()).toBe(letter)
  })

  it("does not move when the app sends the page to where it was told to be", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.turn()
    const letter = chapter.first()
    const before = chapter.part()
    chapter.fold(230, false)
    // The answer to the page that was there before the fold comes while the new one is laid out.
    chapter.readium.scrollToPosition(before)
    vi.runAllTimers()
    expect(chapter.shows(letter)).toBe(true)
    // And the answer to the new one a moment later. It starts with other words.
    chapter.readium.scrollToPosition(chapter.part())
    chapter.fold(100)
    expect(chapter.first()).toBe(letter)
  })

  it("does not move either when the app sends it there long after the fold", () => {
    // A new highlight does that. The part that the app was told is another page by then.
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.turn()
    const letter = chapter.first()
    const before = chapter.part()
    for (const width of [160, 230, 100]) {
      chapter.fold(width)
      chapter.readium.scrollToPosition(before)
      vi.runAllTimers()
      expect(chapter.shows(letter), String(width)).toBe(true)
    }
    // Once the reader has turned the page, that part is a place to go to.
    chapter.turn()
    chapter.readium.scrollToPosition(before)
    expect(chapter.first()).toBe(letter)
  })

  it("is the reader's again as soon as a finger turns the page", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.fold(230, false)
    vi.advanceTimersByTime(50)
    chapter.turn()
    const letter = chapter.first()
    expect(letter).toBeGreaterThan(21 * LETTERS)
    chapter.fold(100)
    expect(chapter.first()).toBe(Math.floor(letter / 100) * 100)
  })

  it("is the reader's too when a touch beside the page turns it", () => {
    // The page took the turn for the fold's, and went back a second later.
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.fold(230, false)
    vi.advanceTimersByTime(50)
    chapter.turnFromBeside()
    expect(chapter.first()).toBeGreaterThan(21 * LETTERS)
    expect(VIEW).toContain("globalThis.readium?.readerTurns?.()")
    expect(swift("ReadiumModule.swift")).toMatch(/view\.turn\(forward: true\)/)
  })

  it("is the page the reader turned back to, also when it shows the words from before", () => {
    // A page that has just got lower or higher shares lines with the one before it.
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.putSpace(-60)
    chapter.turn(-1)
    expect(chapter.first()).toBe(900)
    chapter.fold(230)
    // The first letter there is number 960, and not number 1050 any more.
    expect(chapter.first()).toBe(690)
  })

  it("is told to the app once when the reader has turned the page", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    vi.runAllTimers()
    expect(chapter.wasTurned()).toBe(false)
    chapter.turn(-1)
    expect(chapter.wasTurned()).toBe(true)
    expect(chapter.wasTurned()).toBe(false)
    chapter.turnFromBeside()
    expect(chapter.wasTurned()).toBe(true)
    // The app's own place counts from the moment the app goes there.
    chapter.turn()
    chapter.readium.scrollToId("30")
    vi.runAllTimers()
    expect(chapter.wasTurned()).toBe(false)
    expect(VIEW).toMatch(
      /readium\?\.wasTurned\?\.\(\)[\s\S]*let isPropLocatorOnPage = wasTurned \? false : await propLocatorVisibility/,
    )
  })

  it("is not told again when the page closes a space of its own after the turn", () => {
    // The page has another number then, and nobody has turned it.
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.closesAt(8)
    chapter.turn(-1, false)
    expect(chapter.wasTurned()).toBe(true)
    vi.runAllTimers()
    expect(chapter.first()).toBe(800)
    expect(chapter.wasTurned()).toBe(false)
  })

  it("is no other one after a tap, whatever the page does then", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.tap()
    // The voice turns the page while the finger is still there.
    chapter.readium.scrollToId("23")
    vi.runAllTimers()
    expect(chapter.wasTurned()).toBe(false)
    chapter.tap()
    chapter.readium.scrollToPosition("0.12")
    vi.runAllTimers()
    expect(chapter.wasTurned()).toBe(false)
    chapter.tap()
    // The bars come, and the page has another height and another number.
    chapter.grow(() => {
      chapter.putSpace(50)
      chapter.toPage(12)
      return true
    })
    expect(chapter.wasTurned()).toBe(false)
    chapter.tap()
    // On a busy phone Readium moves the page long after a fold.
    chapter.fold(230)
    chapter.toPage(3)
    vi.runAllTimers()
    expect(chapter.wasTurned()).toBe(false)
  })

  it("is no other one after a swipe that springs back, in no book", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    vi.runAllTimers()
    chapter.springsBack()
    expect(chapter.wasTurned()).toBe(false)
    chapter.readsFromTheRight()
    chapter.springsBack()
    expect(chapter.wasTurned()).toBe(false)
    chapter.turn()
    expect(chapter.wasTurned()).toBe(true)
  })

  it("is another one when the app names a part it was never told of", () => {
    const chapter = openChapter()
    chapter.readium.scrollToId("21")
    chapter.fold(230, false)
    chapter.readium.scrollToPosition("0.12")
    vi.runAllTimers()
    expect(chapter.first()).toBeLessThan(500)
  })
})

describe("a page that got another size", () => {
  it("does not tell the place it still has as a new one", () => {
    // It would get a new time, and with that win over a further place from another device.
    expect(VIEW).toMatch(
      /frame\.size != bounds\.size \{ resizedAt = Date\(\) \}/,
    )
    expect(VIEW).toMatch(
      /emitCurrentLocator\(suppressIfPropLocatorVisible: Date\(\)\.timeIntervalSince\(resizedAt\) < \d\)/,
    )
  })
})
