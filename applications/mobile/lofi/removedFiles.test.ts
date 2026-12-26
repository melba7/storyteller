// LOFI-FORK: which files of a book are removed (see FORK.md).
import { describe, expect, it } from "vitest"

import { type UUID } from "@/uuid"

import { takesWhatPlays } from "./removedFiles"

const bookUuid = "book-1" as UUID
const playing = {
  currentlyPlayingBookUuid: bookUuid,
  currentlyPlayingFormat: "audiobook",
} as const

describe("a book's files that are removed", () => {
  it("leave the audiobook playing when they are its ebook's", () => {
    // "Remove Ebook" stopped the audiobook of the same book and emptied the player.
    expect(takesWhatPlays({ bookUuid, format: "ebook" }, playing)).toBe(false)
    expect(takesWhatPlays({ bookUuid, format: "readaloud" }, playing)).toBe(
      false,
    )
  })

  it("end the player when it plays from them", () => {
    expect(takesWhatPlays({ bookUuid, format: "audiobook" }, playing)).toBe(
      true,
    )
  })

  it("end the player when all of them go, or the book itself", () => {
    expect(takesWhatPlays({ bookUuid }, playing)).toBe(true)
    expect(
      takesWhatPlays(
        { bookUuid, format: "ebook", deleteRecord: true },
        playing,
      ),
    ).toBe(true)
  })

  it("are nothing to a player with another book, or with none", () => {
    const other = "book-2" as UUID
    expect(takesWhatPlays({ bookUuid: other }, playing)).toBe(false)
    expect(
      takesWhatPlays(
        { bookUuid },
        { currentlyPlayingBookUuid: null, currentlyPlayingFormat: null },
      ),
    ).toBe(false)
  })
})
