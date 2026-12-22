// LOFI-FORK: the moves between Books and Podcasts (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { goToSection } from "./goToSection"

const router = () => ({ push: vi.fn(), dismissTo: vi.fn() })

describe("goToSection", () => {
  it("opens Podcasts over Books", () => {
    const moves = router()
    goToSection(moves, "books", "podcasts")
    expect(moves.push).toHaveBeenCalledExactlyOnceWith("/podcasts")
    expect(moves.dismissTo).not.toHaveBeenCalled()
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
