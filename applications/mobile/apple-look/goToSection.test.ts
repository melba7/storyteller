// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { rememberTabFrom, resetLastTab } from "@/modules/podcasts/lastTab"

import { goToSection } from "./goToSection"

const router = () => ({ push: vi.fn(), dismissTo: vi.fn() })

const HOME = "/podcasts/(tabs)/(home)"

describe("goToSection", () => {
  beforeEach(() => {
    resetLastTab()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
  })

  it("goes back to the Podcasts tab one was in", () => {
    const moves = router()
    rememberTabFrom(["podcasts", "(tabs)", "(library)"])
    goToSection(moves, "books", "podcasts")
    expect(moves.push).toHaveBeenCalledExactlyOnceWith(
      "/podcasts/(tabs)/(library)",
    )
  })

  it("opens Podcasts over Books", () => {
    const moves = router()
    goToSection(moves, "books", "podcasts")
    expect(moves.push).toHaveBeenCalledExactlyOnceWith(HOME)
    expect(moves.dismissTo).not.toHaveBeenCalled()
  })

  it("opens Podcasts once for a fast double tap", () => {
    const moves = router()
    goToSection(moves, "books", "podcasts")
    vi.advanceTimersByTime(200)
    goToSection(moves, "books", "podcasts")
    expect(moves.push).toHaveBeenCalledExactlyOnceWith(HOME)
    // A later press opens it again.
    vi.advanceTimersByTime(2_000)
    goToSection(moves, "books", "podcasts")
    expect(moves.push).toHaveBeenCalledTimes(2)
  })

  it("goes back to the Books home that is already there", () => {
    const moves = router()
    goToSection(moves, "podcasts", "books")
    expect(moves.dismissTo).toHaveBeenCalledExactlyOnceWith("/")
    expect(moves.push).not.toHaveBeenCalled()
  })

  it("does nothing in the section one is in", () => {
    const moves = router()
    goToSection(moves, "books", "books")
    goToSection(moves, "podcasts", "podcasts")
    expect(moves.push).not.toHaveBeenCalled()
    expect(moves.dismissTo).not.toHaveBeenCalled()
  })
})
