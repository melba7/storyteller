// LOFI-FORK: tests for the place that a list keeps from page to page (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { addList, bringAlong, keepPlace, placeOf, rowsUntil } from "./listPlace"

const list = () => ({ goTo: vi.fn<(y: number) => void>() })

describe("the place of a list", () => {
  it("is where the same list starts on the next page", () => {
    const first = list()
    const leave = addList("latest", first)
    expect(placeOf("latest")).toBeNull()

    keepPlace("latest", { y: 1240, share: 0.3 })
    expect(placeOf("latest")).toEqual({ y: 1240, share: 0.3 })
    // Another list has a place of its own.
    expect(placeOf("saved")).toBeNull()
    leave()
  })

  it("is the top for a list that stands at its top or is pulled down", () => {
    const leave = addList("latest", list())
    keepPlace("latest", { y: -82, share: 0.1 })
    expect(placeOf("latest")).toBeNull()
    leave()
  })

  it("takes the lists under the page in front along", () => {
    const [under, front] = [list(), list()]
    const leaves = [addList("latest", under), addList("latest", front)]
    keepPlace("latest", { y: 560, share: 0.2 })
    bringAlong("latest", front)
    expect(under.goTo).toHaveBeenCalledExactlyOnceWith(560)
    expect(front.goTo).not.toHaveBeenCalled()
    // Also back to the top, which lies above 0 under a bar.
    keepPlace("latest", { y: -82, share: 0.1 })
    bringAlong("latest", front)
    expect(under.goTo).toHaveBeenLastCalledWith(-82)
    for (const leave of leaves) leave()
  })

  it("stays as long as one page with the list is open", () => {
    const [under, front] = [list(), list()]
    const leaveUnder = addList("latest", under)
    const leaveFront = addList("latest", front)
    keepPlace("latest", { y: 560, share: 0.2 })
    leaveFront()
    expect(placeOf("latest")?.y).toBe(560)
    leaveUnder()
    expect(placeOf("latest")).toBeNull()
    // Nobody is there to say where it stands.
    keepPlace("latest", { y: 560, share: 0.2 })
    expect(placeOf("latest")).toBeNull()
  })
})

describe("the rows that a list draws at once", () => {
  it("reach a little further than the place", () => {
    expect(rowsUntil({ y: 1240, share: 0.25 }, 100)).toBe(34)
    expect(rowsUntil({ y: 9000, share: 1 }, 100)).toBe(100)
    expect(rowsUntil({ y: 40, share: 1 }, 3)).toBe(3)
  })
})
