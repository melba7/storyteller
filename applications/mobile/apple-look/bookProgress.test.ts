// LOFI-FORK: how far into a book one is, in words (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { bookProgress } from "./bookProgress"

// The real API pulls in React Native, which cannot load outside the app.
vi.mock("@/store/localApi", () => ({ localApi: {} }))

type Input = Parameters<typeof bookProgress>[0]

function book({
  at,
  audiobook,
  readaloud,
}: {
  at?: number
  audiobook?: (number | undefined)[]
  readaloud?: (number | undefined)[]
}): Input {
  const manifest = (durations: (number | undefined)[]) => ({
    readingOrder: durations.map((duration) => ({ href: "a.mp3", duration })),
  })
  return {
    position:
      at === undefined
        ? null
        : { locator: { locations: { totalProgression: at } } },
    audiobook: audiobook ? { manifest: manifest(audiobook) } : null,
    readaloud: readaloud ? { audioManifest: manifest(readaloud) } : null,
  } as unknown as Input
}

describe("bookProgress", () => {
  it("says nothing for a book with no place", () => {
    expect(bookProgress(book({ audiobook: [3600] }))).toEqual({
      fraction: null,
      line: "",
    })
  })

  it("says the percent alone when the audio's length is not on the phone", () => {
    expect(bookProgress(book({ at: 0.35 }))).toEqual({
      fraction: 0.35,
      line: "35%",
    })
  })

  it("adds the time left from the audiobook's files", () => {
    expect(bookProgress(book({ at: 0.5, audiobook: [3600, 7200] }))).toEqual({
      fraction: 0.5,
      line: "50% · 1 hr 30 min left",
      left: 5400,
    })
  })

  it("adds the time left from the readaloud's files", () => {
    expect(bookProgress(book({ at: 0.75, readaloud: [2400] })).line).toBe(
      "75% · 10 min left",
    )
  })

  it("counts the time left at the speed the book plays at, as its player does", () => {
    const halfway = book({ at: 0.5, audiobook: [3600, 7200] })
    expect(bookProgress(halfway, 1.5).line).toBe("50% · 1 hr 0 min left")
    expect(bookProgress(halfway, 0.5).line).toBe("50% · 3 hr 0 min left")
    // Less than a minute at that speed.
    expect(bookProgress(book({ at: 0.98, audiobook: [3600] }), 2).line).toBe(
      "98%",
    )
  })

  it("does not guess when a file has no length", () => {
    expect(
      bookProgress(book({ at: 0.5, audiobook: [3600, undefined] })).line,
    ).toBe("50%")
    expect(bookProgress(book({ at: 0.5, audiobook: [] })).line).toBe("50%")
  })

  it("has no time left at the end", () => {
    expect(bookProgress(book({ at: 1, audiobook: [3600] }))).toEqual({
      fraction: 1,
      line: "100%",
    })
  })

  it("keeps a broken number inside the bar", () => {
    expect(bookProgress(book({ at: 1.4 })).fraction).toBe(1)
    expect(bookProgress(book({ at: -1 })).fraction).toBe(0)
    expect(bookProgress(book({ at: NaN })).fraction).toBeNull()
  })
})
