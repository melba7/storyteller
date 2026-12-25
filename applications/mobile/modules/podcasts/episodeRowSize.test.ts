// LOFI-FORK: the podcasts section's episode rows (see docs/POLISH-DESIGN.md, FORK.md).
import { describe, expect, it } from "vitest"

import { BUTTON } from "@/apple-look/look"

import { DOWNLOAD, END_OUT, ORDER_ROW } from "./episodeRowSize"

describe("the sign of a download", () => {
  /** Where a row's words may end on the closed phone. */
  const end = 362

  it("stands in one column in Up Next's rows and in the rows with text under them", () => {
    // Before the dots, in the middle of a square for the finger.
    const inText = end + END_OUT - BUTTON.touch - BUTTON.touch / 2
    // Before the grip's square and the gap that every row of a list to drag has (`gap-3`).
    const inQueue =
      end +
      END_OUT -
      BUTTON.touch -
      12 -
      ORDER_ROW.afterSign -
      DOWNLOAD.size / 2
    expect(inText).toBe(308)
    expect(inQueue).toBe(inText)
  })

  it("leaves a title of Up Next room for more than half of the row", () => {
    const grip = BUTTON.touch - END_OUT + 12
    const sign = ORDER_ROW.beforeSign + DOWNLOAD.size + ORDER_ROW.afterSign
    const title = end - 20 - ORDER_ROW.picture - ORDER_ROW.gap - grip - sign
    expect(title).toBe(212)
  })
})
