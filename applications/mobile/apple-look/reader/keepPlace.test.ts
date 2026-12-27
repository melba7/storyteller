// LOFI-FORK: the scripts that keep the reader's place when the phone folds or turns
// (modules/readium/ios/LofiReaderPage.swift), run here on a made-up chapter (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createContext, runInContext } from "node:vm"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const swift = (name: string) =>
  readFileSync(resolve(__dirname, "../../modules/readium/ios", name), "utf8")
const VIEW = swift("EPUBView.swift")

/** What Swift puts behind the page's own script, joined the way Swift joins it. */
function scripts(): string {
  const own = /var scriptSource = """\n([\s\S]*?)\n +"""/.exec(VIEW)?.[1]
  const added = [
    ...VIEW.matchAll(/scriptSource \+= "(.*?)" \+ (Lofi\w+)\.(\w+)/g),
  ].map(([, between = "", file = "", name = ""]) => {
    const text = new RegExp(
      `static let ${name} = #"""\\n([\\s\\S]*?)\\n +"""#`,
    ).exec(swift(`${file}.swift`))?.[1]
    if (!text) throw new Error(`There is no script ${name}.`)
    return between.replaceAll("\\n", "\n") + text
  })
  if (!own || added.length !== 3) throw new Error("Swift joins other scripts.")
  return (
    own
      .replace("\\(jsFragmentsArray)", "[]")
      .replace("\\(initialLocatorHref)", '"ch1.xhtml"')
      .replaceAll("\\\\", "\\") + added.join("")
  )
}

/** The chapter: forty texts of fifty letters. A page holds as many letters as it is points wide. */
const TEXTS = 40
const LETTERS = 50

type Go = "scrollToId" | "scrollToPosition"
type Letter = { node: { at: number } }

/**
 * A chapter in pages, with Readium's own ways to go to a place in it. On a busy phone the app goes
 * to its place, `early`, before Readium has measured a page. With "resized" the page's body gets
 * another size before that frame too, as when the phone folds or a font comes late, and with
 * "turned" a finger has turned a page by then.
 */
function openChapter(
  ...early: [] | [Go, string] | [Go, string, "resized" | "turned"]
) {
  const styles: string[] = []
  const on = new Map<string, (() => void)[]>()
  const listen = (name: string, listener: () => void) =>
    void on.set(name, [...(on.get(name) ?? []), listener])
  const tell = (name: string) => on.get(name)?.forEach((listener) => listener())
  const watchers = new Map<unknown, () => void>()
  const resized = () => watchers.get(body)?.()
  const body = { style: { setProperty() {}, removeProperty() {} } }
  let isReadAloud = false
  let direction: "ltr" | "rtl" = "ltr"
  let isQuiet = false
  let width = 100
  let left = 0
  let isMeasured = false
  const pages = () => Math.ceil((TEXTS * LETTERS) / width)
  const toPage = (page: number) => {
    const next = Math.min(Math.max(page, 0), pages() - 1) * width
    if (next === left) return
    left = next
    if (!isQuiet) tell("scroll")
  }
  // Readium counts with a page of no width until it has measured one, and that gives the first page.
  const goTo = (page: number) => {
    toPage(isMeasured ? page : 0)
  }
  let picture = Infinity
  let space = 0
  const spot = (letter: number) =>
    space + letter + (letter < picture ? 0 : width)
  const pageOf = (letter: number) => Math.floor(spot(letter) / width)
  const rect = (letter: number) => {
    const x = pageOf(letter) * width - left + (spot(letter) % width) * 0.5
    return { left: x, right: x + 0.5, top: 10, bottom: 20 }
  }
  const nodes = Array.from({ length: TEXTS }, (_, at) => ({
    at,
    data: "x".repeat(LETTERS),
    length: LETTERS,
    isConnected: true,
  }))
  type Node = (typeof nodes)[number]

  const readium = {
    getDecorations: (name: string) => ({
      items: name === "overlay" && isReadAloud ? [{}] : [],
      requestLayout() {},
    }),
    scrollToId: (id: string) => {
      goTo(pageOf(Number(id) * LETTERS))
      return true
    },
    scrollToLocator: () => false,
    scrollToPosition: (part: string) => {
      goTo(Math.floor(Number(part) * pages() + 0.001))
    },
  }
  const root = {
    clientHeight: 100,
    get clientWidth() {
      return width
    },
    style: { getPropertyValue: () => "readium-paged-on" },
  }
  const scroller = {
    get scrollLeft() {
      return left
    },
    set scrollLeft(value: number) {
      toPage(Math.round(value / width))
    },
    get scrollWidth() {
      return pages() * width
    },
  }
  const window = {
    get innerWidth() {
      return width
    },
    innerHeight: 100,
    // From right to left the page after the first one stands at -100.
    get scrollX() {
      return direction === "rtl" ? -left : left
    },
    scrollY: 0,
    location: { href: "readium://book/ch1.xhtml" },
    addEventListener: listen,
    webkit: {
      messageHandlers: new Proxy({}, { get: () => ({ postMessage() {} }) }),
    },
  }
  const context = createContext({
    readium,
    window,
    clearTimeout,
    setTimeout,
    requestAnimationFrame: (frame: () => void) => setTimeout(frame, 16),
    getComputedStyle: () => ({
      direction,
      writingMode: "horizontal-tb",
      // A chapter can be as high after a fold as it was before.
      height: "5000px",
    }),
    NodeFilter: { SHOW_TEXT: 4 },
    IntersectionObserver: class {},
    ResizeObserver: class {
      constructor(readonly hear: () => void) {}
      observe(what: unknown) {
        watchers.set(what, this.hear)
      }
    },
    document: {
      documentElement: root,
      scrollingElement: scroller,
      body,
      head: {
        appendChild: (style: { textContent: string }) =>
          styles.push(style.textContent),
      },
      createElement: () => ({ textContent: "" }),
      createRange: () => {
        let from = 0
        let to = 0
        return {
          setStart: (node: Node, at: number) => {
            from = node.at * LETTERS + at
          },
          setEnd: (node: Node, at: number) => {
            to = node.at * LETTERS + at
          },
          getClientRects: () => [rect(from), rect(to - 1)],
        }
      },
      createTreeWalker: () => {
        let at = -1
        return {
          nextNode: () => ++at < nodes.length,
          get currentNode() {
            return nodes[at]
          },
        }
      },
      getElementById: (id: string) =>
        /^\d+$/.test(id)
          ? { getClientRects: () => [rect(Number(id) * LETTERS)] }
          : null,
      addEventListener: listen,
    },
  })
  runInContext(scripts(), context)
  tell("load")
  if (early.length) readium[early[0]](early[1])
  // Readium drops the frame it had asked for and measures in the one after the last change.
  if (early[2] === "resized") resized()
  if (early[2] === "turned") {
    tell("touchstart")
    toPage(1)
    vi.advanceTimersByTime(500)
  }
  // Readium's watcher was made before ours, so its frame comes first.
  setTimeout(() => {
    isMeasured = true
  }, 16)
  resized()
  vi.runAllTimers()

  return {
    readium,
    styles,
    /** The first letter on the page that is on the screen. */
    first: () => left,
    /** Whether a letter is on the page. */
    shows: (letter: number) => letter >= left && letter < left + width,
    /** What the page tells the app: which part of the chapter it shows. */
    part: () => String(left / width / pages()),
    /** The page gets another size. Readium keeps the points and snaps to a page. */
    fold: (to: number, wait = true) => {
      const points = left
      width = to
      left = Math.min(Math.round(points / width), pages() - 1) * width
      if (left !== points) tell("scroll")
      watchers.get(root)?.()
      resized()
      if (wait) vi.runAllTimers()
    },
    /**
     * The bars go or come, and the page gets another height. `keep` stands for the script that keeps
     * its first line then (firstLine.test.ts). Says in which text the letter is that it was given.
     */
    grow: (keep: () => boolean, wait = true) => {
      const asked: (number | null)[] = []
      Object.assign(readium, {
        firstLine: {
          keep: (letter: Letter | null) => {
            asked.push(letter && letter.node.at)
            return Boolean(letter) && keep()
          },
          close: () => false,
          forget() {},
        },
      })
      root.clientHeight += 60
      // The page hears of a move only after the watchers.
      const points = left
      isQuiet = true
      watchers.get(root)?.()
      isQuiet = false
      if (left !== points) tell("scroll")
      resized()
      if (wait) vi.runAllTimers()
      return asked
    },
    toPage,
    /** A picture that fills a page of its own stands before this letter. */
    putPictureBefore: (letter: number) => {
      picture = letter
    },
    /** So many letters of space stand before the chapter's first one. */
    putSpace: (letters: number) => {
      space = letters
    },
    /** The page's own space goes once the reader has turned the page, and it has another number. */
    closesAt: (page: number) => {
      Object.assign(readium, {
        firstLine: {
          close: () => {
            if (left === page * width) return false
            isQuiet = true
            toPage(page)
            isQuiet = false
            setTimeout(() => {
              tell("scroll")
            })
            return true
          },
        },
      })
    },
    /** The words get another size, or a font comes late. */
    wordsGrow: () => {
      resized()
      vi.runAllTimers()
    },
    /** The voice reads: the app marks the sentence. */
    readAloud: () => {
      isReadAloud = true
    },
    /** A touch beside the page turns it: no finger is seen on the page, and the app says it. */
    turnFromBeside: () => {
      runInContext("readium.readerTurns()", context)
      toPage(left / width + 1)
      vi.runAllTimers()
    },
    /** A finger turns the page, or another number of pages. */
    turn: (pages = 1, wait = true) => {
      tell("touchstart")
      toPage(left / width + pages)
      if (wait) vi.runAllTimers()
    },
    /** A swipe that is not far enough: the page goes back to where it was. */
    springsBack: () => {
      const from = left
      tell("touchstart")
      for (const at of [from + 30, from]) {
        left = at
        tell("scroll")
      }
      vi.runAllTimers()
    },
    /** The book reads from right to left. */
    readsFromTheRight: () => {
      direction = "rtl"
    },
    /** A finger that taps. */
    tap: () => {
      tell("touchstart")
    },
    /** What Swift asks before it tells the app a place. */
    wasTurned: () =>
      runInContext("Boolean(readium.wasTurned?.())", context) as boolean,
  }
}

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
