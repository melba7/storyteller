// LOFI-FORK: tests for the place in a grid of books when its columns change (see FORK.md).
import { type LegendListRef } from "@legendapp/list/react-native"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useGridPlace } from "./useGridPlace"

const ROW = 248
const HEIGHT = 678

/** What React does for the one page of these tests. */
const page = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  at: 0,
  known: [] as unknown[],
  begin: null as (() => () => void) | null,
  end: null as (() => void) | null,
  frame: null as (() => void) | null,
  /** The page is drawn, and its effect runs anew where it has to. */
  draw<Place>(hook: () => Place, takeOver: (place: Place) => void): Place {
    this.at = 0
    const place = hook()
    if (this.begin === null) return place
    // React ends the effect before the list goes over to its new columns.
    this.end?.()
    takeOver(place)
    this.end = this.begin()
    this.begin = null
    return place
  },
}))

vi.mock("react", () => ({
  useRef: (first: unknown) => (page.refs[page.at++] ??= { current: first }),
  useLayoutEffect: (begin: () => () => void, known: unknown[]) => {
    if (known.every((one, index) => one === page.known[index])) return
    page.known = known
    page.begin = begin
  },
}))
vi.mock("react-native", () => ({
  useWindowDimensions: () => ({ height: HEIGHT }),
}))
vi.stubGlobal("requestAnimationFrame", (frame: () => void) => {
  page.frame = frame
  return 1
})
vi.stubGlobal("cancelAnimationFrame", () => {
  page.frame = null
})

/** 72 books in a LegendList: once it has settled it goes where it was told last. */
class Grid {
  columns = 3
  header = 689
  scroll = 0
  private go: (() => void) | null = null
  private told: (() => void) | null = null

  /** The scroll that has the middle of this book's row in the middle of the window. */
  centred = (index: number) =>
    this.header + (Math.floor(index / this.columns) + 0.5) * ROW - HEIGHT / 2
  getState = () => ({
    data: Array.from({ length: 72 }),
    scroll: this.scroll,
    positionAtIndex: (index: number) => Math.floor(index / this.columns) * ROW,
  })
  scrollToIndex = ({ index }: { index: number }) =>
    this.wait(() => this.centred(index))
  scrollToOffset = ({ offset }: { offset: number }) => this.wait(() => offset)
  settle() {
    this.go?.()
    this.go = null
  }

  private wait(where: () => number) {
    this.told?.()
    return new Promise<void>((done) => {
      this.told = done
      this.go = () => {
        this.scroll = where()
        done()
      }
    })
  }
}

let grid: Grid

const draw = (columns: number) =>
  page.draw(
    () => useGridPlace(columns),
    (place) => {
      place.ref.current = grid as unknown as LegendListRef
      grid.columns = columns
    },
  )

/** What stands over the books gets this height, and the list says so. */
function measure(place: ReturnType<typeof draw>, height: number) {
  grid.header = height
  place.onMetricsChange({ headerSize: height, footerSize: 0 })
}

function nextFrame() {
  page.frame?.()
  page.frame = null
}

beforeEach(() => {
  Object.assign(page, {
    refs: [],
    known: [],
    begin: null,
    end: null,
    frame: null,
  })
  grid = new Grid()
  const place = draw(3)
  nextFrame()
  measure(place, 689)
  // Book 9 begins the row in the middle of the closed phone's window.
  grid.scroll = grid.centred(9)
})

describe("the books in the middle of a grid when an iPhone Duo opens", () => {
  it("stay there when what stands over them gets its new height before the list moves", () => {
    const place = draw(6)
    measure(place, 412)
    nextFrame()
    grid.settle()
    expect(grid.scroll).toBe(grid.centred(9))
  })

  it("stay there when that height comes while the list still waits to move", () => {
    const place = draw(6)
    nextFrame()
    measure(place, 412)
    grid.settle()
    expect(grid.scroll).toBe(grid.centred(9))
  })

  it("stay there also when they are the first ones, under what stands over them", () => {
    grid.scroll = grid.centred(3)
    const place = draw(6)
    nextFrame()
    measure(place, 412)
    grid.settle()
    expect(grid.scroll).toBe(grid.centred(3))
  })

  it("stay there when it comes after the list has moved", async () => {
    const place = draw(6)
    nextFrame()
    grid.settle()
    await Promise.resolve()
    measure(place, 412)
    grid.settle()
    expect(grid.scroll).toBe(grid.centred(9))
  })

  it("do not come back once the reader has gone on", async () => {
    const place = draw(6)
    nextFrame()
    measure(place, 412)
    grid.settle()
    await Promise.resolve()
    grid.scroll = 1500
    measure(place, 478)
    grid.settle()
    expect(grid.scroll).toBe(1566)
  })
})
