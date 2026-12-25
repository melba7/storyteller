import { describe, expect, it } from "vitest"

import { lineHasSentences, readerPlace } from "./readerPlace"

const none = { top: 0, bottom: 0, left: 0, right: 0 }
const CLOSED = { width: 466, height: 678 }
const OPEN = { width: 951, height: 669 }
const UPRIGHT = { width: 669, height: 951 }
const HALF = { width: 470, height: 669 }

/** Every window the reader can have, with what iOS says about it. */
const windows = {
  closed: readerPlace(CLOSED, { ...none, right: 84 }, "trailing"),
  closedSide: readerPlace(
    { width: 678, height: 466 },
    { ...none, left: 84 },
    "leading",
  ),
  open: readerPlace(OPEN, { ...none, right: 84 }, "trailing"),
  upright: readerPlace(UPRIGHT, { ...none, top: 76, bottom: 29 }, null),
  splitLeft: readerPlace(HALF, none, "leading"),
  splitRight: readerPlace(HALF, { ...none, right: 84 }, "trailing"),
  iphone: readerPlace(
    { width: 402, height: 874 },
    { ...none, top: 62, bottom: 34 },
    null,
  ),
  iphoneSide: readerPlace(
    { width: 874, height: 402 },
    { top: 0, bottom: 20, left: 62, right: 62 },
    null,
  ),
}

describe("the reader's buttons", () => {
  it("stand in the strip where iOS puts those of other pages", () => {
    expect(windows.closed.bar).toEqual({
      kind: "strip",
      side: "right",
      top: 174,
    })
    expect(windows.open.bar).toEqual({ kind: "strip", side: "right", top: 124 })
    expect(windows.splitRight.bar).toEqual({
      kind: "strip",
      side: "right",
      top: 124,
    })
    // No clock there, so they begin at the top.
    expect(windows.splitLeft.bar).toEqual({
      kind: "strip",
      side: "left",
      top: 24,
    })
    // Below the camera.
    expect(windows.closedSide.bar).toEqual({
      kind: "strip",
      side: "left",
      top: 80,
    })
  })

  it("stand in a row on top of an open phone that stands and of an iPhone", () => {
    // Beside the clock.
    expect(windows.upright.bar).toEqual({
      kind: "row",
      top: 24,
      left: 20,
      right: 145,
    })
    // Below it.
    expect(windows.iphone.bar).toEqual({
      kind: "row",
      top: 62,
      left: 16,
      right: 16,
    })
  })
})

describe("the reader's page", () => {
  it("has its middle on the fold, so that no word lies there", () => {
    const { page } = windows.open
    expect(page.left).toBe(page.right)
    expect(page.left).toBe(84)
  })

  it("keeps the strip free, also where iOS does not count it", () => {
    expect(windows.closed.page).toMatchObject({ left: 0, right: 84 })
    expect(windows.splitLeft.page).toMatchObject({ left: 84, right: 0 })
  })
})

describe("the line at the bottom", () => {
  it("is never laid across the fold, nor under both of two pages", () => {
    expect(windows.open.line.left).toBeGreaterThan(OPEN.width / 2)
    expect(windows.iphoneSide.line.left).toBeGreaterThan(874 / 2)
  })

  it("has the track right above the glass, as wide as it, in every window", () => {
    for (const { line, track } of Object.values(windows)) {
      expect(track).toMatchObject({ left: line.left, right: line.right })
      expect(track.bottom + track.height / 2).toBe(
        line.bottom + line.height + 10,
      )
    }
  })

  it("begins and ends with the words on two pages", () => {
    // 28 is the gutter that LofiReaderPage.swift gives a page with two columns.
    expect(windows.open.line).toMatchObject({
      left: OPEN.width / 2 + 28,
      right: 84 + 28,
    })
    expect(windows.iphoneSide.line.right).toBe(62 + 28)
  })

  it("is below the words in every window", () => {
    for (const { page, line, track } of Object.values(windows)) {
      expect(page.bottom).toBeGreaterThanOrEqual(line.bottom + line.height)
      expect(page.bottom).toBeGreaterThanOrEqual(track.bottom + track.height)
    }
  })

  it("has room for a cover, a chapter's name and a button in every window", () => {
    const sizes = {
      closed: CLOSED,
      open: OPEN,
      upright: UPRIGHT,
      splitLeft: HALF,
      splitRight: HALF,
      closedSide: { width: 678 },
      iphone: { width: 402 },
      iphoneSide: { width: 874 },
    }
    for (const [name, { width }] of Object.entries(sizes)) {
      const { line } = windows[name as keyof typeof windows]
      expect(width - line.left - line.right).toBeGreaterThanOrEqual(250)
    }
  })

  it("has the buttons for sentences only on a wide page", () => {
    expect(lineHasSentences(UPRIGHT, windows.upright.line)).toBe(true)
    expect(lineHasSentences(CLOSED, windows.closed.line)).toBe(false)
    expect(lineHasSentences(OPEN, windows.open.line)).toBe(false)
  })
})
