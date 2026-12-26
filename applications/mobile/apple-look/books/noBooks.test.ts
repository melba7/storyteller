// LOFI-FORK: what Books says while there is not a single book (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import { noBooksLine } from "./noBooks"

describe("Books without a single book", () => {
  it("names the way to them, and does not ask for a server that is there", () => {
    expect(noBooksLine(false, "Library")).toBe(
      "Connect your Storyteller server, or import a book in Library.",
    )
    // It said "Connect your Storyteller server" also to somebody whose server was only out of reach.
    expect(noBooksLine(true, "the menu above")).toBe(
      "Your server has sent none so far. Pull down to try again, or import a book in the menu above.",
    )
  })

  it("says the same on all three pages", () => {
    for (const page of ["BooksHome", "BooksNew", "BooksLibrary"]) {
      const code = readFileSync(resolve(__dirname, `${page}.tsx`), "utf8")
      expect(code).toContain("useNoBooks(")
      expect(code).not.toContain("No Books Yet")
    }
  })
})
