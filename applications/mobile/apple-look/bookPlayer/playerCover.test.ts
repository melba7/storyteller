// LOFI-FORK: tests for the cover of the Books player (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { playerCover } from "./playerCover"

vi.mock("@/apple-look/useBookCoverColor", () => ({
  useBookCoverColor: () => null,
}))
vi.mock("@/apple-look/useCoverColors", () => ({ useCoverColors: () => null }))
vi.mock("@/apple-look/player/playerColors", () => ({
  playerColors: () => null,
}))

type Book = Parameters<typeof playerCover>[0]

const TEXT = { kind: "text", shape: 2 / 3 }
const AUDIO = { kind: "audio", shape: 1 }

const none: Book = {
  ebook: null,
  readaloud: null,
  audiobookCoverUrl: null,
  audioCoverSha256: null,
  ebookCoverUrl: null,
  textCoverSha256: null,
}
const withText = { ...none, readaloud: {} } as Book

describe("the cover in the Books player", () => {
  it("is the book's own where there is a text, and else the audio's square one", () => {
    const both = { ebookCoverUrl: "cover.jpg", audioCoverSha256: "a" }
    expect(playerCover({ ...withText, ...both })).toEqual(TEXT)
    expect(playerCover({ ...none, ...both })).toEqual(AUDIO)
  })

  it("is the other one where that one is missing", () => {
    expect(playerCover({ ...withText, audioCoverSha256: "a" })).toEqual(AUDIO)
    expect(playerCover({ ...none, textCoverSha256: "b" })).toEqual(TEXT)
    expect(playerCover(withText)).toEqual(TEXT)
    expect(playerCover(none)).toEqual(AUDIO)
  })
})
