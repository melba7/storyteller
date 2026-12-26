// LOFI-FORK: the marks of a page that scrolls stand on their words after a fold
// (modules/readium/ios/LofiReaderPage.swift), run here on a made-up page (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { runInNewContext } from "node:vm"

import { describe, expect, it } from "vitest"

const swift = (name: string) =>
  readFileSync(resolve(__dirname, "../../modules/readium/ios", name), "utf8")
const KEEP_PLACE = /static let keepPlace = #"""\n([\s\S]*?)\n +"""#/.exec(
  swift("LofiReaderPage.swift"),
)![1]!

/** A page whose body keeps its size, as a page that scrolls does between 808 and 951 points. */
function openPage(width: number) {
  const watched = new Map<unknown, () => void>()
  const laidOut: string[] = []
  const root = {
    clientWidth: width,
    style: { getPropertyValue: () => "readium-scroll-on" },
  }
  runInNewContext(KEEP_PLACE, {
    readium: {
      scrollToId: () => true,
      scrollToLocator: () => false,
      scrollToPosition() {},
      getDecorations: (name: string) => ({
        requestLayout: () => void laidOut.push(name),
      }),
    },
    // Its width comes later than the page's, and "resize" not with every fold.
    window: { innerWidth: width, innerHeight: 589, addEventListener() {} },
    document: {
      documentElement: root,
      createRange: () => ({}),
      addEventListener() {},
    },
    ResizeObserver: class {
      constructor(readonly hear: () => void) {}
      observe(what: unknown) {
        watched.set(what, this.hear)
        this.hear()
      }
    },
  })
  return {
    laidOut,
    /** The page gets this width. The body, and with it Readium's own watch, hears nothing. */
    widen: (to: number) => {
      root.clientWidth = to
      watched.get(root)?.()
    },
  }
}

describe("the marks on a page that scrolls", () => {
  it("are laid out anew when the page gets another width, before the window says so", () => {
    // An iPhone Duo opens: first the new window with the closed phone's sides, then its own.
    const page = openPage(867)
    page.widen(951)
    expect(page.laidOut).toEqual(["highlights", "overlay"])
  })

  it("stay as they are while the width is the same", () => {
    const page = openPage(951)
    page.widen(951)
    expect(page.laidOut).toEqual([])
  })

  it("are all the marks the reader draws", () => {
    const drawn = [
      ...swift("EPUBView.swift").matchAll(/apply\(.*, in: "(\w+)"\)/g),
    ]
    const names = [...new Set(drawn.map(([, name]) => name))].sort()
    expect(names).toEqual(["highlights", "overlay"])
  })
})
