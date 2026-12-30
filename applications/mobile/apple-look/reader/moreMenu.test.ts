import { describe, expect, it } from "vitest"

import { type ReaderNow, moreEntries, toldBy } from "./moreMenu"

const now: ReaderNow = {
  voice: true,
  sentences: true,
  speed: "1.25×",
  sleep: false,
  sounds: true,
  scrolls: false,
  told: { mode: "text", scope: "chapter" },
}

/** The ids of all entries that can be chosen, from top to bottom. */
const ids = (state: ReaderNow) =>
  moreEntries(state).flatMap(({ id, entries }) =>
    entries ? entries.map((entry) => entry.id) : [id],
  )

describe("the reader's more menu", () => {
  it("has everything the column of eight buttons had and the bar has not", () => {
    expect(ids(now)).toEqual([
      "back",
      "on",
      "speed",
      "sleep",
      "sounds",
      "pages",
      "scroll",
      "search",
      "details",
      "told",
    ])
  })

  it("offers no listening for a book without a voice", () => {
    const words = ids({ ...now, voice: false, sounds: null })
    expect(words).toEqual(["pages", "scroll", "search", "details", "told"])
  })

  it("offers Ask Anything where the bar has no button for it", () => {
    expect(ids(now)).not.toContain("ask")
    const words = ids({ ...now, ask: true })
    expect(words.indexOf("ask")).toBe(words.indexOf("search") - 1)
  })

  it("leaves the sentences to the line at the bottom where they fit", () => {
    expect(ids({ ...now, sentences: false })).not.toContain("back")
  })

  it("says what is set", () => {
    const titles = moreEntries({ ...now, sleep: true, sounds: false })
      .flatMap(({ entries }) => entries ?? [])
      .map(({ title }) => title)
    expect(titles).toContain("Speed: 1.25×")
    expect(titles).toContain("Sleep Timer: On")
    expect(titles).toContain("Sounds: Off")
    const layout = moreEntries({ ...now, scrolls: true }).find(
      ({ id }) => id === "layout",
    )
    expect(layout?.entries?.map(({ on }) => on)).toEqual([false, true])
  })

  it("knows what the line at the bottom is told to show", () => {
    expect(toldBy("told audio book")).toEqual({ mode: "audio", scope: "book" })
    expect(toldBy("speed")).toBeNull()
  })
})
