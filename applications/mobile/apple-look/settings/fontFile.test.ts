// LOFI-FORK: the name and the file of a font that is added (see FORK.md).
import { describe, expect, it } from "vitest"

import { fontEntry, nameProblem, offeredName } from "./fontFile"

describe("a font that is added", () => {
  it("is offered a name one can read", () => {
    expect(offeredName("Atkinson-Hyperlegible_Regular.ttf")).toBe(
      "Atkinson Hyperlegible",
    )
    expect(offeredName("Inter-VariableFont_wght.ttf")).toBe("Inter")
    expect(offeredName("Bookerly.otf")).toBe("Bookerly")
  })

  it("is kept in a file of its name, with its own ending", () => {
    expect(fontEntry("My Font", "MyFont-Regular.TTF")).toEqual({
      name: "My Font",
      filename: "My_Font.ttf",
      type: "ttf",
    })
    expect(fontEntry("Other", "other.otf").filename).toBe("Other.otf")
  })

  it("needs a name of its own that can be a file", () => {
    const fonts = [fontEntry("Bookerly", "b.ttf")]
    expect(nameProblem("", fonts)).toBe("The font needs a name.")
    expect(nameProblem("bookerly", fonts)).toContain("already a font named")
    expect(nameProblem("Literata", [])).toContain("already a font named")
    expect(nameProblem("a/b", fonts)).toContain("can’t have")
    expect(nameProblem("Georgia", fonts)).toBeNull()
  })
})
