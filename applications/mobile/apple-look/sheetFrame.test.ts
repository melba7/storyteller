// LOFI-FORK: tests for the frame of the reader's sheets (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  clearAround,
  clearSides,
  coverBeside,
  fillsScreen,
  sheetFrame,
} from "./sheetFrame"

const upright = { width: 402, height: 874 }
const onItsSide = { width: 874, height: 402 }
const notch = { left: 62, right: 62 }

describe("fillsScreen", () => {
  it("is a phone on its side, where iOS shows no sheets", () => {
    expect(fillsScreen(onItsSide)).toBe(true)
    expect(fillsScreen({ width: 667, height: 375 })).toBe(true)
  })

  it("is a closed iPhone Duo on its side", () => {
    expect(fillsScreen({ width: 678, height: 466 })).toBe(true)
  })

  it("is not an upright phone, an open iPhone Duo or an iPad", () => {
    expect(fillsScreen(upright)).toBe(false)
    expect(fillsScreen({ width: 466, height: 678 })).toBe(false)
    expect(fillsScreen({ width: 669, height: 951 })).toBe(false)
    expect(fillsScreen({ width: 951, height: 669 })).toBe(false)
    expect(fillsScreen({ width: 1180, height: 820 })).toBe(false)
  })
})

describe("coverBeside", () => {
  it("is a phone on its side and an open iPhone Duo", () => {
    expect(coverBeside(onItsSide)).toBe(true)
    expect(coverBeside({ width: 678, height: 466 })).toBe(true)
    expect(coverBeside({ width: 951, height: 669 })).toBe(true)
  })

  it("is not a window with room for a large cover above the controls", () => {
    expect(coverBeside(upright)).toBe(false)
    expect(coverBeside({ width: 466, height: 678 })).toBe(false)
    expect(coverBeside({ width: 669, height: 951 })).toBe(false)
    expect(coverBeside({ width: 1180, height: 820 })).toBe(false)
  })
})

const strip = { left: 0, right: 84 }

describe("clearSides", () => {
  it("is as wide as the camera or a closed Duo's strip", () => {
    expect(clearSides(notch)).toEqual({ paddingLeft: 62, paddingRight: 62 })
    expect(clearSides(strip)).toEqual({ paddingLeft: 0, paddingRight: 84 })
  })

  it("keeps the least margin where nothing is in the way", () => {
    expect(clearSides(strip, 16)).toEqual({ paddingLeft: 16, paddingRight: 84 })
  })
})

describe("clearAround", () => {
  it("adds nothing to the sheet of an open iPhone Duo", () => {
    expect(clearAround({ left: 0, right: 0 }, 16)).toEqual({
      paddingLeft: 0,
      paddingRight: 0,
    })
  })

  it("adds what the rows' own margin leaves open", () => {
    expect(clearAround(strip, 16)).toEqual({ paddingLeft: 0, paddingRight: 68 })
    expect(clearAround(notch, 16)).toEqual({
      paddingLeft: 46,
      paddingRight: 46,
    })
  })
})

describe("sheetFrame", () => {
  it("leaves a sheet as it is", () => {
    expect(sheetFrame({ window: upright, insets: notch, height: 617 })).toEqual(
      { full: false, height: 617, top: 24, sides: null },
    )
  })

  it("fills a phone on its side, clear of the notch, with room for a button", () => {
    expect(
      sheetFrame({ window: onItsSide, insets: notch, height: 289 }),
    ).toEqual({
      full: true,
      height: 402,
      top: 48,
      sides: { paddingLeft: 62, paddingRight: 62 },
    })
  })

  it("has room for the title and its round Close where there is one", () => {
    for (const window of [upright, onItsSide]) {
      const { top } = sheetFrame({
        window,
        insets: notch,
        height: 289,
        titled: true,
      })
      expect(top).toBe(68)
    }
  })

  it("fills it also when the sheet is only as high as what is in it", () => {
    expect(
      sheetFrame({ window: onItsSide, insets: notch, height: undefined })
        .height,
    ).toBe(402)
    expect(
      sheetFrame({ window: upright, insets: notch, height: undefined }).height,
    ).toBeUndefined()
  })
})
