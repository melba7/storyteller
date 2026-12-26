// LOFI-FORK: the one column of the settings pages (see FORK.md).
import { describe, expect, it } from "vitest"

import { type Room } from "@/apple-look/foldRules"
import { pageFrame } from "@/modules/podcasts/pageFrame"

import { COLUMN_MAX, SHEET_SIDE, columnSides, sheetColumn } from "./column"

function column(room: Room) {
  const { paddingLeft, paddingRight } = columnSides(pageFrame(room))
  return {
    paddingLeft,
    paddingRight,
    width: room.width - paddingLeft - paddingRight,
  }
}

describe("the column of a settings page", () => {
  it("fills a phone and stays clear of the closed Duo's strip", () => {
    expect(column({ width: 390, height: 844, left: 0, right: 0 })).toEqual({
      paddingLeft: 16,
      paddingRight: 16,
      width: 358,
    })
    const closed = column({ width: 466, height: 678, left: 0, right: 84 })
    expect(closed.width).toBe(342)
  })

  it("is at most as wide as reads well, in the middle of what is free", () => {
    const wide = column({ width: 951, height: 669, left: 0, right: 0 })
    expect(wide.width).toBeLessThanOrEqual(COLUMN_MAX + 1)
    expect(wide.paddingLeft).toBe(wide.paddingRight)
    const strip = column({ width: 951, height: 669, left: 0, right: 84 })
    expect(strip.paddingRight - strip.paddingLeft).toBe(84)
  })

  it("stands in a sheet where iOS puts the title and the buttons", () => {
    const closed = sheetColumn({ width: 454, height: 670, left: 0, right: 84 })
    expect(closed).toEqual({
      paddingLeft: SHEET_SIDE,
      paddingRight: 84 + SHEET_SIDE,
    })
    const open = sheetColumn({ width: 653, height: 661, left: 0, right: 0 })
    expect(open).toEqual({ paddingLeft: SHEET_SIDE, paddingRight: SHEET_SIDE })
  })
})
