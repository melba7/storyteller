// LOFI-FORK: tests for the frame of the reader's sheets (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  FIELD_ROW,
  clearSides,
  fieldUnderTitle,
  fillsScreen,
  sheetFrame,
  titleOver,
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

describe("fieldUnderTitle", () => {
  it("is so on a phone, a closed iPhone Duo and in Split View", () => {
    expect(fieldUnderTitle(upright)).toBe(true)
    expect(fieldUnderTitle({ width: 466, height: 678 })).toBe(true)
    expect(fieldUnderTitle({ width: 678, height: 466 })).toBe(true)
    expect(fieldUnderTitle({ width: 470, height: 669 })).toBe(true)
  })

  it("is not so on the open phone, where the field stands beside the title", () => {
    expect(fieldUnderTitle({ width: 951, height: 669 })).toBe(false)
    expect(fieldUnderTitle({ width: 669, height: 951 })).toBe(false)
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

describe("titleOver", () => {
  const closed = { width: 466, height: 678 }
  const closedOnItsSide = { width: 678, height: 466 }
  const open = { width: 951, height: 669 }

  it("leaves the title to iOS where there is no strip", () => {
    expect(titleOver({ strip: null, search: false, window: upright })).toBe(
      null,
    )
    expect(titleOver({ strip: null, search: true, window: upright })).toBe(null)
  })

  it("has the page draw its title where the page begins, beside a strip", () => {
    for (const strip of ["leading", "trailing"] as const) {
      expect(titleOver({ strip, search: false, window: closed })).toBe(0)
      expect(titleOver({ strip, search: true, window: open })).toBe(0)
    }
  })

  it("has iOS draw the title over a search field, where it stands right", () => {
    expect(titleOver({ strip: "trailing", search: true, window: closed })).toBe(
      null,
    )
  })

  it("has the page draw it over the field where iOS would begin at the strip", () => {
    const window = closedOnItsSide
    expect(titleOver({ strip: "leading", search: true, window })).toBe(
      FIELD_ROW,
    )
    // The left app of a Split View.
    expect(
      titleOver({
        strip: "leading",
        search: true,
        window: { width: 470, height: 669 },
      }),
    ).toBe(FIELD_ROW)
  })
})
