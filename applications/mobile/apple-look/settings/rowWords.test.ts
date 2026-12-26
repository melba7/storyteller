// LOFI-FORK: what VoiceOver reads for a row of the settings (see FORK.md).
import { describe, expect, it } from "vitest"

import { rowWords } from "./rowWords"

describe("the words of a row", () => {
  it("are its title, its value and its quiet line", () => {
    expect(rowWords("GitHub Backup", "On", "Finds ads")).toBe(
      "GitHub Backup, On, Finds ads",
    )
  })

  it("leave out what is not there, or is drawn", () => {
    expect(rowWords("Import Shows", undefined)).toBe("Import Shows")
    expect(rowWords("Playback", undefined, "")).toBe("Playback")
    expect(rowWords("Book Server", { type: "Text" } as never)).toBe(
      "Book Server",
    )
  })
})
