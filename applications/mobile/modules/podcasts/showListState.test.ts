// LOFI-FORK: tests for the state of a show's list (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { createShowLists } from "./showListState"

describe("a show's list on two pages", () => {
  it("is filtered on both, and starts anew when both have gone", () => {
    const lists = createShowLists()
    const page = vi.fn()
    const beside = vi.fn()
    const leavePage = lists.subscribe("a", page)
    const leaveBeside = lists.subscribe("a", beside)
    lists.set("a", { filter: "unplayed" })
    lists.set("a", { term: "boat" })
    expect(lists.get("a")).toEqual({ filter: "unplayed", term: "boat" })
    expect(page).toHaveBeenCalledTimes(2)
    expect(beside).toHaveBeenCalledTimes(2)

    leaveBeside()
    expect(lists.get("a").filter).toBe("unplayed")
    leavePage()
    expect(lists.get("a")).toEqual({ filter: "all", term: "" })
  })

  it("is one for each show", () => {
    const lists = createShowLists()
    const other = vi.fn()
    lists.subscribe("a", vi.fn())
    lists.subscribe("b", other)
    lists.set("a", { filter: "saved" })
    expect(lists.get("b").filter).toBe("all")
    expect(other).not.toHaveBeenCalled()
  })

  it("keeps the same answer until something changes", () => {
    const lists = createShowLists()
    lists.subscribe("a", vi.fn())
    expect(lists.get("a")).toBe(lists.get("a"))
    expect(lists.get("nobody")).toBe(lists.get("nobody"))
  })
})
