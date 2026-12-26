import { describe, expect, it } from "vitest"

import { gridFrame } from "@/apple-look/tileRules"

import { rowGrid } from "./chartRows"

const flat = { bigWords: false, bent: false }
const open = { width: 951, height: 669, left: 0, right: 84 }

describe("rowGrid", () => {
  it("is one column on a closed, an upright and a turned phone", () => {
    for (const room of [
      { width: 466, height: 678, left: 0, right: 84 },
      { width: 669, height: 951, left: 0, right: 0 },
      { width: 678, height: 466, left: 0, right: 84 },
    ]) {
      const grid = gridFrame("shows", room, flat)
      const rows = rowGrid(grid)
      expect(rows.columns).toBe(1)
      const cells = grid.columns * grid.cell + (grid.columns - 1) * grid.gap
      expect(rows.cell).toBeCloseTo(cells, 5)
      expect(rows.left).toBe(grid.left)
    }
  })

  it("is two columns on the open phone, as wide as the grid of covers and well apart", () => {
    const grid = gridFrame("shows", open, flat)
    const rows = rowGrid(grid)
    expect(rows.columns).toBe(2)
    expect(rows.middle).toBe(40)
    const covers = 4 * grid.cell + 2 * grid.gap + grid.middle
    expect(2 * rows.cell + rows.middle).toBeCloseTo(covers, 5)
    expect(rows.left).toBe(grid.left)
  })

  it("keeps both columns off the fold while the phone is half folded", () => {
    const grid = gridFrame("shows", open, { ...flat, bent: true })
    const { left, cell, middle } = rowGrid(grid)
    expect(left + cell).toBeLessThan(open.width / 2)
    expect(left + cell + middle).toBeGreaterThan(open.width / 2)
  })
})
