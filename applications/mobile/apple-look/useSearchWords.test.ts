// LOFI-FORK: tests for the words of a search and the lists that answer them (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type Section } from "./section"
import { useFromTop, useSearchWords } from "./useSearchWords"

/** What React does for the one page of these tests: it draws it again as long as something changes. */
const page = vi.hoisted(() => ({
  half: "books" as "books" | "podcasts",
  kept: [] as unknown[],
  at: 0,
  changed: false,
  effects: [] as (() => void)[],
  draw<Result>(hook: () => Result): Result {
    let result: Result
    do {
      this.at = 0
      this.changed = false
      result = hook()
      for (const run of this.effects.splice(0)) run()
    } while (this.changed)
    return result
  },
}))

vi.mock("react", () => ({
  useRef: (first: unknown) => (page.kept[page.at++] ??= { current: first }),
  useState: (first: unknown) => {
    const at = page.at++
    page.kept[at] ??= { state: first }
    const own = page.kept[at] as { state: unknown }
    const set = (next: unknown) => {
      const state =
        typeof next === "function"
          ? (next as (old: unknown) => unknown)(own.state)
          : next
      page.changed ||= state !== own.state
      own.state = state
    }
    return [own.state, set]
  },
  useEffect: (run: () => void, known: unknown[]) => {
    const at = page.at++
    const old = page.kept[at] as unknown[] | undefined
    if (old && known.every((one, index) => one === old[index])) return
    page.kept[at] = known
    page.effects.push(run)
  },
}))
vi.mock("./TabHalf", () => ({ useTabHalf: () => page.half }))

/** Where iOS has a list that nobody scrolled: under the bar. */
const REST = -76

/** A half's Search with its list, and the list in the left half of the open phone. */
const draw = (half: Section = "books") =>
  page.draw(() => {
    const list = useFromTop()
    const left = useFromTop()
    const { term, search } = useSearchWords(half, [list, left])
    return { term, search, list, left, rounds: [list.round, left.round] }
  })

/** A finger drags a list from one place to another. */
function drag(which: "list" | "left", from: number, to: number) {
  const at = (y: number) =>
    ({ nativeEvent: { contentOffset: { x: 0, y } } }) as never
  const { drags } = draw()[which]
  drags.onScrollBeginDrag(at(from))
  drags.onScrollEndDrag(at(to))
}

function type(words: string) {
  draw().search(words)
  return draw()
}

beforeEach(() => {
  page.half = "books"
  page.kept = []
})

describe("the lists that answer a search", () => {
  it("start at the top for other words, when a finger had scrolled them", () => {
    expect(type("sea").rounds).toEqual([0, 0])
    drag("list", REST, 420)
    // A space is no other word.
    expect(type("sea ").rounds).toEqual([0, 0])
    expect(type("sea s").rounds).toEqual([1, 0])
    // The new one stands at its top.
    expect(type("sea st").rounds).toEqual([1, 0])
    drag("left", REST, 90)
    expect(type("sea").rounds).toEqual([1, 1])
  })

  it("start at the top after the phone was folded, where the list rests under a higher bar", () => {
    type("lamp")
    // On the open phone a pull down puts the keyboard away. The list rests at -76 there.
    drag("list", REST, REST - 14)
    // Folded, the field has a row of its own: the list rests at -128, and a finger scrolls it a little.
    drag("list", -128, -90)
    expect(type("lamps").rounds).toEqual([1, 0])
  })

  it("stay the same ones while nobody scrolls them", () => {
    type("sea")
    // The drag that puts the keyboard away moves nothing.
    drag("list", REST, REST)
    // Scrolled, and back at the top.
    drag("left", REST, 300)
    drag("left", 300, REST)
    expect(type("seal").rounds).toEqual([0, 0])
  })

  it("start at the top when the search ends, with and without words", () => {
    type("sea")
    drag("list", REST, 420)
    // iOS tells it twice: that the search ended, and that the field is empty.
    draw().search("")
    expect(type("")).toMatchObject({ term: "", rounds: [1, 0] })
    drag("list", REST, 420)
    expect(type("").rounds).toEqual([2, 0])
  })

  it("start at the top one by one, for what was chosen in the other one", () => {
    type("sea")
    drag("list", REST, 420)
    drag("left", REST, 420)
    draw().list.fromTop()
    expect(draw()).toMatchObject({ term: "sea", rounds: [1, 0] })
  })
})

describe("the words of a search", () => {
  it("go when the tab shows its other half, as they do from iOS's field", () => {
    type("sea")
    drag("list", REST, 420)
    page.half = "podcasts"
    expect(draw()).toMatchObject({ term: "", rounds: [1, 0] })
    page.half = "books"
    expect(draw()).toMatchObject({ term: "", rounds: [1, 0] })
  })

  it("stay while the page is drawn again", () => {
    type("sea")
    expect(draw()).toMatchObject({ term: "sea", rounds: [0, 0] })
  })
})
