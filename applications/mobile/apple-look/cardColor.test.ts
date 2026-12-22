// LOFI-FORK: the cards of grouped lists in dark themes (see FORK.md).
import { describe, expect, it } from "vitest"

import { cardColor } from "./cardColor"

describe("cardColor", () => {
  it("is the theme's background in light mode, where the page is grey", () => {
    const day = { foreground: "#212529", background: "#ffffff" }
    expect(cardColor(day, false)).toBe("#ffffff")
  })

  it("is a step from the page towards the text in dark mode, or the card would not show", () => {
    const night = { foreground: "#dee2e6", background: "#212529" }
    expect(cardColor(night, true)).toBe("#34383c")
    expect(
      cardColor({ foreground: "#ffffff", background: "#000000" }, true),
    ).toBe("#191919")
  })

  it("is the background when a colour is written in a way it can't read", () => {
    const odd = { foreground: "white", background: "#212529" }
    expect(cardColor(odd, true)).toBe("#212529")
  })
})
