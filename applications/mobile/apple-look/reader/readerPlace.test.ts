import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import {
  type Low,
  type ReaderPlace,
  lineForm,
  lineWidth,
  messageRoom,
  pageWith,
  readerPlace,
} from "./readerPlace"

const none = { top: 0, bottom: 0, left: 0, right: 0 }
const CLOSED = { width: 466, height: 678 }
const OPEN = { width: 951, height: 669 }
const UPRIGHT = { width: 669, height: 951 }
const HALF = { width: 470, height: 669 }
const LYING = { width: 678, height: 466 }
const IPHONE = { width: 402, height: 874 }

const IPHONE_SIDE = { width: 874, height: 402 }

/** Every window the reader can have, with what iOS says about it. */
const windows = {
  closed: readerPlace(CLOSED, { ...none, right: 84 }, "trailing"),
  closedSide: readerPlace(LYING, { ...none, left: 84 }, "leading"),
  open: readerPlace(OPEN, { ...none, right: 84 }, "trailing"),
  half: readerPlace(OPEN, { ...none, right: 84 }, "trailing", true),
  upright: readerPlace(UPRIGHT, { ...none, top: 76, bottom: 29 }, null),
  splitLeft: readerPlace(HALF, none, "leading"),
  splitRight: readerPlace(HALF, { ...none, right: 84 }, "trailing"),
  iphone: readerPlace(IPHONE, { ...none, top: 62, bottom: 34 }, null),
  iphoneSide: readerPlace(
    IPHONE_SIDE,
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

  it("is two pages only at both sides of the fold, or on an iPhone's side", () => {
    // The rule is in the styles that the page gets. An upright page is nearly as wide as it is high,
    // now that it ends above the hand.
    const [, from, wide, high] =
      /min-width: (\d+)px\) and \(min-aspect-ratio: (\d+)\/(\d+)\) \{\s+html:root \{ --RS__colCount: 2/
        .exec(
          readFileSync(
            resolve(
              __dirname,
              "../../modules/readium/ios/LofiReaderPage.swift",
            ),
            "utf8",
          ),
        )!
        .map(Number)
    const isTwo = (window: typeof OPEN, { page }: ReaderPlace) => {
      const width = window.width - page.left - page.right
      const height = window.height - page.top - page.bottom
      return width >= from! && width / height >= wide! / high!
    }
    expect(isTwo(OPEN, windows.open)).toBe(true)
    expect(isTwo(OPEN, windows.half)).toBe(true)
    expect(isTwo(IPHONE_SIDE, windows.iphoneSide)).toBe(true)
    expect(isTwo(UPRIGHT, windows.upright)).toBe(false)
    expect(isTwo(LYING, windows.closedSide)).toBe(false)
    // The same phone with everything on it larger (iOS's "Larger Text" display).
    const larger = { width: 612, height: 870 }
    expect(isTwo(larger, readerPlace(larger, none, null))).toBe(false)
  })

  it("keeps the strip free, also where iOS does not count it", () => {
    expect(windows.closed.page).toMatchObject({ left: 0, right: 84 })
    expect(windows.splitLeft.page).toMatchObject({ left: 84, right: 0 })
  })
})

describe("the part under the page where the hand holds the phone", () => {
  const { upright, ...others } = windows
  const insets = { ...none, top: 76, bottom: 29 }

  it("is as high as a thumb is wide, on an open phone held upright", () => {
    // 6 points are a millimetre of its glass, and its frame has 3.5 more.
    expect(upright.hand / 6.04 + 3.5).toBeGreaterThan(25)
    // The bar stands on it, and the words end above the bar.
    expect(upright.line).toMatchObject({ bottom: 132, height: 48 })
    expect(upright.page.bottom).toBe(192)
  })

  it("is the same on a phone that is half folded, so that no word moves", () => {
    expect(readerPlace(UPRIGHT, insets, null, true)).toEqual(upright)
  })

  it("stays empty when the bars are away, and the words get only their room", () => {
    expect(pageWith("away", upright, insets)).toEqual({
      ...upright.page,
      bottom: upright.hand,
    })
    expect(pageWith("shown", upright, insets)).toBe(upright.page)
  })

  it("stays empty under a page that the bars may lie over", () => {
    expect(pageWith("over", upright, insets)).toMatchObject({
      top: 76,
      bottom: 132,
    })
    expect(
      pageWith("over", windows.iphone, { ...none, top: 62, bottom: 34 }),
    ).toMatchObject({ top: 62, bottom: 34 })
  })

  it("is not there in any other window, where a tap moves no word", () => {
    for (const place of Object.values(others)) {
      expect(place.hand).toBe(0)
      expect(place.line.bottom).toBe(24)
      expect(pageWith("away", place, none)).toBe(place.page)
    }
  })
})

describe("what the reader says in place of a page", () => {
  it("has the room beside the strip, as other pages have, and no bar below it", () => {
    const strip = { ...none, right: 84, bottom: 21 }
    // Two pages of a book are equally wide; a message stands in the middle of what one sees.
    expect(messageRoom(OPEN, strip, "trailing")).toEqual({
      left: 0,
      right: 84,
      top: 24,
      bottom: 24,
    })
    expect(messageRoom(HALF, none, "leading")).toMatchObject({
      left: 84,
      right: 0,
    })
  })

  it("is the lower half of a phone that stands half folded, as in the player", () => {
    const upright = { ...none, top: 76, bottom: 29 }
    expect(messageRoom(UPRIGHT, upright, null, true)).toEqual({
      left: 0,
      right: 0,
      top: 475.5,
      bottom: 29,
    })
    expect(messageRoom(UPRIGHT, upright, null).top).toBe(88)
    // With a fold that stands, the message itself goes into the left half (emptyPlace.ts).
    expect(
      messageRoom(OPEN, { ...none, right: 84 }, "trailing", true).top,
    ).toBe(24)
  })

  it("begins under the row with Back where there is no strip", () => {
    const iphone = { ...none, top: 62, bottom: 34 }
    expect(messageRoom(IPHONE, iphone, null)).toEqual({
      left: 0,
      right: 0,
      top: 126,
      bottom: 34,
    })
  })
})

describe("the bar at the bottom", () => {
  /** Where it begins and ends, and its upper and lower edge, as in a picture of the app. */
  const box = (window: { width: number; height: number }, line: Low) => ({
    x: [line.left, window.width - line.right],
    y: [window.height - line.bottom - line.height, window.height - line.bottom],
  })

  it("stands where the app's own mini player does", () => {
    // Measured in pictures of Home in the same position.
    expect(box(CLOSED, windows.closed.line)).toEqual({
      x: [50, 340],
      y: [606, 654],
    })
    expect(box(OPEN, windows.open.line)).toEqual({
      x: [92.5, 782.5],
      y: [597, 645],
    })
    expect(box(OPEN, windows.half.line)).toEqual({
      x: [55, 401],
      y: [597, 645],
    })
    expect(box(LYING, windows.closedSide.line)).toEqual({
      x: [204, 550],
      y: [394, 442],
    })
    expect(box(UPRIGHT, windows.upright.line).x).toEqual([134.5, 534.5])
    expect(box(IPHONE, windows.iphone.line).x).toEqual([21, 381])
  })

  it("stands in the same place in every narrow window, mirrored where the strip is", () => {
    const right = box(HALF, windows.splitRight.line)
    const left = box(HALF, windows.splitLeft.line)
    expect(right.x).toEqual([50, 344])
    expect(left.x).toEqual([470 - 344, 470 - 50])
    expect(left.y).toEqual(right.y)
  })

  it("lies across the fold only while the phone is flat", () => {
    expect(windows.half.line.right).toBeGreaterThan(OPEN.width / 2)
    expect(windows.half.page).toEqual(windows.open.page)
  })

  it("has no words of the book under it in any window", () => {
    for (const { page, line } of Object.values(windows)) {
      expect(page.bottom).toBeGreaterThanOrEqual(line.bottom + line.height + 8)
      // The page ended 70 above the bar's lower edge while a track stood over the glass.
      expect(page.bottom).toBeLessThan(line.bottom + 70)
    }
  })

  it("has the three buttons in front only when it is long", () => {
    const form = (window: { width: number }, line: Low) =>
      lineForm(lineWidth(window, line))
    expect(form(OPEN, windows.open.line)).toBe("long")
    // Half folded, on its side, upright and on an iPhone they stand after the words.
    expect(form(OPEN, windows.half.line)).toBe("sentences")
    expect(form(LYING, windows.closedSide.line)).toBe("sentences")
    expect(form(UPRIGHT, windows.upright.line)).toBe("sentences")
    expect(form(IPHONE, windows.iphone.line)).toBe("sentences")
    // Here the words need the room, and the "…" menu has the two for sentences.
    expect(form(CLOSED, windows.closed.line)).toBe("short")
    expect(form(HALF, windows.splitLeft.line)).toBe("short")
    expect(form(HALF, windows.splitRight.line)).toBe("short")
  })
})
