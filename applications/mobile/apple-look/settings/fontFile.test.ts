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

  it("is kept in a file whose name stays whole in an address", () => {
    for (const name of ["Mono #2", "Which?", "100% Round"]) {
      const { filename } = fontEntry(name, "a.ttf")
      const address = `file:///fonts/${filename}`
      expect(new URL(address).pathname, name).toBe(`/fonts/${filename}`)
      expect(decodeURI(address), name).toBe(address)
    }
    // Two names never lead to one file.
    expect(fontEntry("A#", "a.ttf").filename).not.toBe(
      fontEntry("A?", "a.ttf").filename,
    )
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
