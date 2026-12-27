// LOFI-FORK: the script that keeps a page's first line when the page gets higher or lower
// (modules/readium/ios/LofiFirstLine.swift). It runs here on made-up chapters, cut into pages the way
// WebKit does it (see FORK.md). In WebKit itself it was tried by hand.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { runInNewContext } from "node:vm"

import { describe, expect, it } from "vitest"

const SCRIPT = /static let script = #"""\n([\s\S]*?)\n +"""#/.exec(
  readFileSync(
    resolve(__dirname, "../../modules/readium/ios/LofiFirstLine.swift"),
    "utf8",
  ),
)![1]!

const LINE = 25
const BETWEEN = 9
const WIDTH = 669
/** The page of an open phone held upright, with its bars and without them. */
const LOW = 671
const HIGH = 731

/** An element with only the styles that are set on it. */
function element(own: Record<string, string> = {}) {
  let styles = { ...own }
  return {
    style: {
      setProperty: (name: string, value: string) => void (styles[name] = value),
      removeProperty: (name: string) => void delete styles[name],
    },
    getAttribute: () =>
      Object.keys(styles).length ? JSON.stringify(styles) : null,
    setAttribute: (_: string, value: string) =>
      void (styles = JSON.parse(value) as Record<string, string>),
    removeAttribute: () => void (styles = {}),
    styles: () => styles,
    points: (name: string) => parseFloat(styles[name] ?? "0"),
  }
}

/** So many lines of text, or a picture of this height. */
type Part = { lines: number } | { picture: number }
type Rect = { left: number; top: number; height: number }

/** `words` that stand right in the body, or in a table, whose cells take no break. */
function openChapter(
  parts: Part[],
  {
    own,
    words,
  }: { own?: Record<string, string>; words?: "bare" | "table" } = {},
) {
  const body = element()
  const blocks = parts.map((part) => {
    const block = { ...element(own), part }
    return Object.assign(block, {
      contains: (node: unknown) =>
        (node as { parentElement?: unknown }).parentElement === block,
      getClientRects: (): Rect[] => {
        const line = cut().find((one) => one.block === block)
        return line ? [rectOf(line)] : []
      },
    })
  })
  type Block = (typeof blocks)[number]
  let height = LOW
  let scrollX = 0
  let columns = "1"
  let looks = 0

  /** Every line: on which page it stands, and how far down. */
  function cut() {
    const lines: { block: Block; page: number; top: number }[] = []
    let page = 0
    let y = body.points("padding-top")
    const next = () => {
      page++
      y = 0
    }
    const fit = (tall: number) => {
      if (y > 0 && y + tall > height) next()
    }
    for (const block of blocks) {
      if (block.styles()["break-before"] && y > 0 && !words) next()
      else if (y > 0) y += BETWEEN
      y += block.points("padding-top")
      if ("picture" in block.part) {
        fit(block.part.picture)
        y += block.part.picture
        continue
      }
      for (let line = 0; line < block.part.lines; line++) {
        fit(LINE)
        lines.push({ block, page, top: y })
        y += LINE
      }
    }
    return lines
  }
  const rectOf = ({ page, top }: { page: number; top: number }) => ({
    left: page * WIDTH + 44 - scrollX,
    top,
    height: LINE,
  })

  const root = {
    getBoundingClientRect: () => ({ height }),
  }
  const page: {
    firstLine?: {
      keep: (letter: unknown) => boolean
      close: (letter: unknown) => boolean
      forget: () => void
    }
  } = {}
  runInNewContext(SCRIPT, {
    readium: page,
    window: {
      innerWidth: WIDTH,
      get scrollX() {
        return scrollX
      },
    },
    document: {
      documentElement: root,
      body,
      scrollingElement: {
        set scrollLeft(to: number) {
          scrollX = to
        },
      },
    },
    getComputedStyle: (of: unknown) =>
      of === root
        ? { columnCount: columns }
        : {
            display: "block",
            lineHeight: `${LINE}px`,
            paddingTop: `${(of as Block).points("padding-top")}px`,
          },
  })

  const shown = () => scrollX / WIDTH
  /** The number of the first line on the page that is on the screen. */
  const first = () => cut().findIndex((line) => line.page === shown())
  /** What the page's other script remembers of a line. */
  const letter = (number: number) => {
    const at = (line?: { block: Block }) => ({
      parentElement: words === "bare" ? body : line?.block,
    })
    const node = at(cut()[number])
    return {
      node,
      ahead: 0,
      rect: () => {
        looks++
        return rectOf(cut()[number]!)
      },
      before: () => {
        const line = cut()[number - 1]
        return line && { node: at(line), rect: rectOf(line) }
      },
    }
  }
  return {
    body,
    blocks,
    first,
    shown,
    pages: () => cut().at(-1)!.page + 1,
    turnTo: (to: number) => void (scrollX = to * WIDTH),
    /** How much is empty at the end of a page, or between two paragraphs on it. */
    empty: (at: number) => {
      const lines = cut().filter((line) => line.page === at)
      let space = height - lines.at(-1)!.top - LINE
      lines.forEach(({ top }, i) => {
        space = Math.max(space, top - (lines[i - 1]?.top ?? -LINE) - LINE)
      })
      return space
    },
    /** The bars go or come, and the page has their room or not. Says how often it was laid out. */
    resize: (to: number) => {
      const line = letter(first())
      height = to
      looks = 0
      expect(page.firstLine!.keep(line)).toBe(true)
      return looks
    },
    close: () => page.firstLine!.close(letter(first())),
    keepOnTwoPages: () => {
      columns = "2"
      return page.firstLine!.keep(letter(first()))
    },
  }
}

/** Paragraphs of one to `most` lines, and here and there a picture. The same ones every time. */
function parts(count: number, most: number, pictures = false): Part[] {
  let seed = count * 31 + most
  const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
  return Array.from({ length: count }, () =>
    pictures && next() < 0.1
      ? { picture: 120 + 60 * Math.floor(next() * 5) }
      : { lines: 1 + Math.floor(next() * most) },
  )
}

const chapters = {
  "long paragraphs": parts(60, 12),
  talk: parts(200, 2),
  pictures: parts(90, 8, true),
}

describe("a page that gets higher or lower", () => {
  for (const [name, chapter] of Object.entries(chapters))
    it(`begins with the same line on every page of a chapter with ${name}`, () => {
      const pages = openChapter(chapter).pages()
      for (let page = 0; page < pages; page++) {
        const book = openChapter(chapter)
        book.turnTo(page)
        const line = book.first()
        for (const height of [HIGH, LOW, HIGH]) {
          // Each look lays the chapter out anew, and that takes time.
          expect(book.resize(height)).toBeLessThan(14)
          expect(book.first(), `page ${page}, ${height} high`).toBe(line)
        }
      }
    })

  for (const words of ["bare", "table"] as const)
    it(`begins with the same line, or close to it, where no paragraph takes a break (${words})`, () => {
      // The line stood near the end of its page, and each change of the bars went a page back.
      const chapter = chapters["long paragraphs"]
      const pages = openChapter(chapter, { words }).pages()
      const above: number[] = []
      for (let page = 1; page < pages; page++) {
        const book = openChapter(chapter, { words })
        book.turnTo(page)
        const line = book.first()
        book.resize(HIGH)
        above.push(line - book.first())
      }
      expect(Math.max(...above)).toBeLessThan(4)
      expect(above.filter((lines) => lines > 0).length).toBeLessThan(pages / 4)
    })

  it("leaves little of the page before it empty when there is only text", () => {
    const book = openChapter(chapters["long paragraphs"])
    for (let page = 1; page < book.pages(); page++) {
      book.turnTo(page)
      book.resize(HIGH)
      expect(book.empty(book.shown() - 1), `page ${page}`).toBeLessThan(150)
      book.resize(LOW)
    }
  })

  it("closes that space when one turns back to it, and begins with the same line", () => {
    let closed = 0
    const pages = openChapter(chapters.talk).pages()
    for (let page = 2; page < pages; page++) {
      const book = openChapter(chapters.talk)
      book.turnTo(page)
      book.resize(HIGH)
      book.turnTo(book.shown() - 1)
      const line = book.first()
      if (book.close()) closed++
      expect(book.first()).toBe(line)
      expect(book.empty(book.shown())).toBeLessThan(2 * LINE)
      // The page is the reader's now, and nothing on it moves any more.
      expect(book.close()).toBe(false)
    }
    expect(closed).toBeGreaterThan(0)
  })

  it("lets a chapter begin at the top of its first page", () => {
    let closed = 0
    const pages = openChapter(chapters.pictures).pages()
    for (let page = 1; page < pages; page++) {
      const book = openChapter(chapters.pictures)
      book.turnTo(page)
      book.resize(HIGH)
      const isMoved = book.body.points("padding-top") > 0
      book.turnTo(0)
      const isClosed = book.close()
      if (isMoved) {
        closed++
        expect(isClosed).toBe(true)
      }
      expect(book.body.styles()).toEqual({})
      expect(book.first()).toBe(0)
    }
    expect(closed).toBeGreaterThan(0)
  })

  it("leaves a paragraph the style that the book gave it", () => {
    const own = { "padding-top": "3px", color: "red" }
    const book = openChapter(chapters.talk, { own })
    for (let page = 1; page < 12; page++) {
      book.turnTo(page)
      book.resize(page % 2 ? HIGH : LOW)
      const changed = book.blocks.filter(
        (block) => JSON.stringify(block.styles()) !== JSON.stringify(own),
      )
      expect(changed.length).toBeLessThan(2)
      for (const block of changed)
        expect(block.styles()).toMatchObject({ color: "red" })
    }
  })

  it("is left alone where a screen has two pages", () => {
    const book = openChapter(chapters.talk)
    book.turnTo(3)
    expect(book.keepOnTwoPages()).toBe(false)
    expect(book.body.styles()).toEqual({})
  })
})
