// LOFI-FORK: the script that modules/readium/ios/EPUBView.swift puts into every page of a book, run
// here on a made-up page (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { runInNewContext } from "node:vm"

import { describe, expect, it } from "vitest"

const SWIFT = readFileSync(
  resolve(__dirname, "../modules/readium/ios/EPUBView.swift"),
  "utf8",
)

/** The script as Swift writes it for a reader who is in the chapter with these sentences. */
function scriptFor(sentences: string[]): string {
  const source = /var scriptSource = """\n([\s\S]*?)\n +"""/.exec(SWIFT)?.[1]
  if (!source) throw new Error("EPUBView.swift has no such script any more.")
  return source
    .replace("\\(jsFragmentsArray)", JSON.stringify(sentences))
    .replace("\\(initialLocatorHref)", JSON.stringify("text/ch1.xhtml"))
    .replaceAll("\\\\", "\\")
}

type Frame = { left: number; screenWidth: number }

/** A page 600 points wide that has the elements `ids`, in a frame of the screen or without one. */
function openPage(sentences: string[], ids: string[], frame?: Frame) {
  const told: string[] = []
  const listeners = new Map<string, (event: object) => void>()
  const page = {
    readium: { getDecorations: () => ({ items: [] }) },
    storyteller: {} as { getFragmentPageProportion?: unknown },
    IntersectionObserver: class {
      observe(element: object | null) {
        if (!element) throw new TypeError("There is no element to observe.")
      }
    },
    document: {
      addEventListener: (name: string, listener: (event: object) => void) =>
        listeners.set(name, listener),
      getElementById: (id: string) => (ids.includes(id) ? { id } : null),
    },
    window: {
      innerWidth: 600,
      location: { href: "readium://book/text/ch1.xhtml" },
      frameElement: frame && {
        getBoundingClientRect: () => ({ left: frame.left }),
      },
      top: {
        document: { documentElement: { clientWidth: frame?.screenWidth } },
      },
      webkit: {
        messageHandlers: new Proxy(
          {},
          {
            get: (_, name) => ({ postMessage: () => told.push(String(name)) }),
          },
        ),
      },
    },
  }
  runInNewContext(scriptFor(sentences), page)
  return {
    storyteller: page.storyteller,
    tapAt: (clientX: number) => {
      told.length = 0
      listeners.get("click")?.({
        clientX,
        clientY: 100,
        target: { closest: () => null },
      })
      return told.join()
    },
  }
}

const BACK = "storytellerNavPrev"
const ON = "storytellerNavNext"
const BARS = "storytellerMiddleTouch"

describe("the script in a page of a book", () => {
  it("runs to its end in a chapter that is loaded ahead", () => {
    // The next chapter gets its script while the reader is still in this one. What stands after the
    // sentences in the script was missing there, the two columns of a wide phone among it.
    const next = openPage(["ch1-s1", "ch1-s2"], ["ch2-s1"])
    expect(next.storyteller.getFragmentPageProportion).toBeTypeOf("function")
  })

  it("turns the page at its edges and shows the bars from its middle", () => {
    const page = openPage(["ch1-s1"], ["ch1-s1"])
    expect([20, 300, 580].map(page.tapAt)).toEqual([BACK, BARS, ON])
  })

  it("does the same in a book of pictures, whose page is a frame", () => {
    const page = openPage([], [], { left: 0, screenWidth: 600 })
    expect([20, 300, 580].map(page.tapAt)).toEqual([BACK, BARS, ON])
  })

  it("turns two pages side by side only at the edges of the screen", () => {
    const left = openPage([], [], { left: 0, screenWidth: 1200 })
    expect([20, 580].map(left.tapAt)).toEqual([BACK, BARS])
    const right = openPage([], [], { left: 600, screenWidth: 1200 })
    expect([20, 580].map(right.tapAt)).toEqual([BARS, ON])
  })
})
