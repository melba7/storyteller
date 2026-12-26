// LOFI-FORK: a heading keeps one line where there is room for it (useWordsWidth.ts, see FORK.md).
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { filesWith } from "./lookRules"
import { nextRoom } from "./wordsRoom"

const through = (...widths: number[]) =>
  widths.reduce(nextRoom, { width: 0, times: 0 })

describe("the room of a heading's words", () => {
  it("is a new one when its row has grown", () => {
    // An iPhone Duo that is opened: for a moment the page has its new sides in its old width, and
    // the row is very narrow. "Latest Episodes" was measured there and kept its two lines.
    expect(through(350, 90, 420).times).toBe(1)
    expect(through(90, 420, 90, 420).times).toBe(2)
  })

  it("stays the same in the first row, and in one that got narrower", () => {
    // The words themselves make a row narrower when they get the width of their longest line. To
    // measure them again for that would never end.
    expect(through(350).times).toBe(0)
    expect(through(350, 172).times).toBe(0)
    expect(through(350, 350.2).times).toBe(0)
  })

  it("does not draw a heading again for the same width", () => {
    const room = through(350)
    expect(nextRoom(room, 350)).toBe(room)
  })

  it("is told by every row whose words are measured", () => {
    const measured = filesWith(/= useWordsWidth\(/)
    expect(measured).toContain(join("apple-look", "SectionHeader.tsx"))
    expect(filesWith(/onLayout=\{onRoom\}/)).toEqual(measured)
  })
})
