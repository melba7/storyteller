// LOFI-FORK: the one column of the settings pages (see FORK.md).
import { describe, expect, it } from "vitest"

import { pageFrame } from "@/modules/podcasts/pageFrame"

import { COLUMN_MAX, columnSides } from "./column"

function column(window: number, insets: { left: number; right: number }) {
  const { paddingLeft, paddingRight } = columnSides(pageFrame(window, insets))
  return { paddingLeft, paddingRight, width: window - paddingLeft - paddingRight }
}

describe("the column of a settings page", () => {
  it("fills a phone and stays clear of the closed Duo's strip", () => {
    expect(column(390, { left: 0, right: 0 })).toEqual({
      paddingLeft: 16,
      paddingRight: 16,
      width: 358,
    })
    expect(column(466, { left: 0, right: 104 }).width).toBe(342)
  })

  it("is at most as wide as reads well, in the middle of what is free", () => {
    const wide = column(951, { left: 0, right: 0 })
    expect(wide.width).toBeLessThanOrEqual(COLUMN_MAX + 1)
    expect(wide.paddingLeft).toBe(wide.paddingRight)
    const besideStrip = column(951, { left: 0, right: 84 })
    expect(besideStrip.paddingRight - besideStrip.paddingLeft).toBe(84 - 20)
  })
})
