// LOFI-FORK: what the page Sounds says after a folder was read (see FORK.md).
import { describe, expect, it } from "vitest"

import { importedWords, syncedWords } from "./folderWords"

const nothing = {
  folderName: "LofiMusic",
  recordings: 1,
  scores: 0,
  atmosphereTracks: 0,
  notDownloaded: 0,
}

describe("the words after a sounds folder was read", () => {
  it("name only what came", () => {
    expect(importedWords(nothing as never)).toBe(
      "Imported 1 sound from “LofiMusic”.",
    )
    expect(
      importedWords({
        ...nothing,
        recordings: 40,
        scores: 1,
        atmosphereTracks: 2,
      } as never),
    ).toBe(
      "Imported 40 sounds from “LofiMusic”. 1 book score. 2 book atmosphere tracks.",
    )
  })

  it("say what iCloud still has to send, and what to do then", () => {
    expect(importedWords({ ...nothing, notDownloaded: 3 } as never)).toContain(
      "3 files are still coming from iCloud. Check for new files",
    )
    expect(
      syncedWords({
        description: "New: 1 book score",
        notDownloaded: 1,
      } as never),
    ).toBe(
      "New: 1 book score. Files still in iCloud are downloading. Check again in a while.",
    )
    expect(
      syncedWords({ description: "Nothing new", notDownloaded: 0 } as never),
    ).toBe("Nothing new.")
  })
})
