// LOFI-FORK: a made-up chapter for the tests of the scripts that keep the reader's place
// (modules/readium/ios/LofiReaderPage.swift). It is joined and run the way Swift does it (see
// FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createContext, runInContext } from "node:vm"

import { vi } from "vitest"

export const swift = (name: string) =>
  readFileSync(resolve(__dirname, "../../modules/readium/ios", name), "utf8")
export const VIEW = swift("EPUBView.swift")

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
export const TEXTS = 40
export const LETTERS = 50

type Go = "scrollToId" | "scrollToPosition"
type Letter = { node: { at: number } }

/**
 * A chapter in pages, with Readium's own ways to go to a place in it. On a busy phone the app goes
 * to its place, `early`, before Readium has measured a page. With "resized" the page's body gets
 * another size before that frame too, as when the phone folds or a font comes late, and with
 * "turned" a finger has turned a page by then.
 */
export function openChapter(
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
