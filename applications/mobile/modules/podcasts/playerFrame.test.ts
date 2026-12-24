import { describe, expect, it } from "vitest"

import {
  MIN_ART_AREA,
  actionGap,
  artworkMorph,
  artworkPlan,
  artworkRect,
  artworkSides,
  headerRowHeight,
  minPanelArea,
  panelNeedsRoom,
  playGlyph,
  rowHeightFor,
  sheetGutters,
  sheetHalves,
  splitWidths,
  transportSizes,
} from "./playerFrame"

describe("panelNeedsRoom", () => {
  it("is true for a panel over the folded iPhone Duo's sheet", () => {
    expect(panelNeedsRoom(670, true, 1)).toBe(true)
  })
  it("is false on a normal phone, and while the artwork shows", () => {
    expect(panelNeedsRoom(812, true, 1)).toBe(false)
    expect(panelNeedsRoom(812, true, 0.85)).toBe(false)
    expect(panelNeedsRoom(670, false, 1)).toBe(false)
  })
  it("is true on a normal phone with large text, whose lines leave a panel one row", () => {
    expect(panelNeedsRoom(812, true, 1.35)).toBe(true)
    expect(panelNeedsRoom(812, true, 1.94)).toBe(true)
    expect(panelNeedsRoom(812, false, 1.94)).toBe(false)
  })
  it("is false until the sheet is measured", () => {
    expect(panelNeedsRoom(0, true, 1.94)).toBe(false)
  })
})

describe("minPanelArea", () => {
  it("is a title and a row and a half, whose words grow up to 1.5 times", () => {
    expect(minPanelArea(1)).toBe(140)
    expect(minPanelArea(1.94)).toBe(210)
    expect(minPanelArea(0.85)).toBe(140)
  })
})

describe("splitWidths", () => {
  it("gives both columns a whole width that adds up to the sheet", () => {
    expect(splitWidths(652)).toEqual({ area: 286, controls: 366 })
    expect(splitWidths(874)).toEqual({ area: 384, controls: 490 })
  })
})

describe("sheetHalves", () => {
  it("puts two set widths beside each other on a phone on its side", () => {
    const { area, controls } = sheetHalves(true, 874)
    expect(area).toMatchObject({ width: 384, flexGrow: 0, flexShrink: 0 })
    expect(controls).toMatchObject({ width: 490, flexGrow: 0, flexShrink: 0 })
  })
  it("gives the artwork what the controls leave when it stands above them", () => {
    const { area, controls } = sheetHalves(false, 402)
    expect(area).toEqual({ height: 0, flexGrow: 1, flexShrink: 1 })
    expect(controls).toEqual({ flexGrow: 0, flexShrink: 1 })
  })
  it("never uses a flex basis, which React Native keeps when the direction turns", () => {
    for (const split of [true, false]) {
      for (const half of Object.values(sheetHalves(split, 874))) {
        expect(half).not.toHaveProperty("flex")
        expect(half).not.toHaveProperty("flexBasis")
      }
    }
  })
})

describe("artworkSides", () => {
  const sides = (insets: { left: number; right: number }, split: boolean) =>
    artworkSides({
      insets,
      gutters: sheetGutters({ side: 32, insets, sideBySide: split }),
      sideBySide: split,
    })

  it("centres the artwork over the controls, beside a closed Duo's strip too", () => {
    expect(sides({ left: 0, right: 0 }, false)).toEqual({ left: 32, right: 32 })
    expect(sides({ left: 0, right: 76 }, false)).toEqual({
      left: 32,
      right: 76,
    })
  })

  it("keeps it clear of the notch beside the controls", () => {
    expect(sides({ left: 62, right: 62 }, true)).toEqual({ left: 62, right: 0 })
  })

  it("is as far from an open Duo's edge as from the controls, and as big as a book's cover", () => {
    expect(sides({ left: 0, right: 0 }, true)).toEqual({ left: 16, right: 0 })
  })
})

describe("artworkPlan", () => {
  const base = { sheetWidth: 393, areaWidth: 393, grabber: 24, minArea: 140 }
  it("is edge to edge, as wide as the sheet, before the area is measured", () => {
    expect(
      artworkPlan({ ...base, areaHeight: null, sideBySide: false }),
    ).toEqual({ kind: "edge", height: 393 })
  })
  it("stays edge to edge on a normal phone", () => {
    expect(
      artworkPlan({ ...base, areaHeight: 330, sideBySide: false }),
    ).toEqual({ kind: "edge", height: 354 })
  })
  it("is left out when the area is too small, but not when it is unmeasured", () => {
    expect(
      artworkPlan({ ...base, areaHeight: 0, sideBySide: false }).kind,
    ).toBe("hidden")
    expect(
      artworkPlan({ ...base, areaHeight: 139, sideBySide: false }).kind,
    ).toBe("hidden")
  })
  it("shows a small cover where the folded Duo leaves about 133 pt", () => {
    expect(
      artworkPlan({
        sheetWidth: 466,
        areaWidth: 466,
        areaHeight: 133,
        grabber: 24,
        minArea: MIN_ART_AREA,
        sideBySide: false,
      }),
    ).toEqual({ kind: "contained", height: 133 })
  })
  it("is a contained square on a wide sheet with little height", () => {
    expect(
      artworkPlan({
        sheetWidth: 600,
        areaWidth: 600,
        areaHeight: 280,
        grabber: 24,
        minArea: 140,
        sideBySide: false,
      }).kind,
    ).toBe("contained")
  })
  it("is contained in the left half when side by side", () => {
    expect(
      artworkPlan({
        sheetWidth: 852,
        areaWidth: 426,
        areaHeight: 330,
        grabber: 24,
        minArea: 140,
        sideBySide: true,
      }),
    ).toEqual({ kind: "contained", height: 330 })
  })
})

describe("sheetGutters", () => {
  it("keeps 32 each side in portrait", () => {
    expect(
      sheetGutters({
        side: 32,
        insets: { left: 0, right: 0 },
        sideBySide: false,
      }),
    ).toEqual({
      areaLeft: 32,
      areaRight: 32,
      controlsLeft: 32,
      controlsRight: 32,
    })
  })
  it("clears the island and the Duo strip", () => {
    expect(
      sheetGutters({
        side: 32,
        insets: { left: 62, right: 40 },
        sideBySide: false,
      }),
    ).toEqual({
      areaLeft: 62,
      areaRight: 40,
      controlsLeft: 62,
      controlsRight: 40,
    })
  })
  it("uses each inset only at its own screen edge when side by side", () => {
    expect(
      sheetGutters({
        side: 32,
        insets: { left: 62, right: 40 },
        sideBySide: true,
      }),
    ).toEqual({
      areaLeft: 62,
      areaRight: 16,
      controlsLeft: 16,
      controlsRight: 40,
    })
  })
})

describe("rowHeightFor", () => {
  it("is unchanged at the default text size", () => {
    expect(rowHeightFor(76, 1)).toBe(76)
    expect(rowHeightFor(76, 0.8)).toBe(76)
  })
  it("grows with the text and stops at 1.5 times", () => {
    expect(rowHeightFor(64, 1.2)).toBe(77)
    expect(rowHeightFor(64, 3)).toBe(96)
  })
})

describe("transportSizes", () => {
  const normal = { play: 72, skip: 56, side: 48 }
  it("has the Books player's sizes when the row is wide enough or not measured", () => {
    expect(transportSizes(null)).toEqual(normal)
    expect(transportSizes(280)).toEqual(normal)
    expect(transportSizes(330)).toEqual(normal)
  })
  it("shrinks to fit a 320 pt screen (256 pt row)", () => {
    const s = transportSizes(256)
    expect(s.play + s.skip * 2 + s.side * 2).toBeLessThanOrEqual(256)
    expect(s.side).toBeGreaterThanOrEqual(44)
  })
  it("never goes under the smallest sizes", () => {
    expect(transportSizes(100)).toEqual({ play: 64, skip: 48, side: 44 })
  })
  it("has a smaller play button where the height is short", () => {
    expect(transportSizes(null, true)).toEqual({ ...normal, play: 64 })
    expect(transportSizes(330, true)).toEqual({ ...normal, play: 64 })
  })
})

describe("actionGap", () => {
  it("keeps 16 when the buttons fit", () => {
    expect(actionGap(null, 5)).toBe(16)
    expect(actionGap(304, 5)).toBe(16)
    expect(actionGap(400, 5)).toBe(16)
  })
  it("tightens in a narrow row", () => {
    expect(actionGap(288, 5)).toBe(12)
  })
  it("never goes under 4 and handles a single button", () => {
    expect(actionGap(200, 5)).toBe(4)
    expect(actionGap(100, 1)).toBe(16)
  })
})

describe("playGlyph", () => {
  it("is big in the full box and smaller in a smaller one", () => {
    expect(playGlyph(72)).toBe(46)
    expect(playGlyph(64)).toBe(41)
    expect(playGlyph(52)).toBe(33)
  })
})

describe("headerRowHeight", () => {
  it("is the artwork's height, and grows with large text up to 1.4 times", () => {
    expect(headerRowHeight(1)).toBe(44)
    expect(headerRowHeight(0.8)).toBe(44)
    expect(headerRowHeight(1.4)).toBe(62)
    expect(headerRowHeight(3)).toBe(62)
  })
})

describe("artworkRect", () => {
  const area = { width: 402, top: 24, sides: { left: 32, right: 32 } }
  it("is the sheet's width from its top when edge to edge", () => {
    expect(artworkRect({ kind: "edge", height: 390 }, area)).toEqual({
      x: 0,
      y: 0,
      width: 402,
      height: 390,
    })
  })
  it("is a square in the middle of the area when contained", () => {
    expect(artworkRect({ kind: "contained", height: 216 }, area)).toEqual({
      x: 101,
      y: 32,
      width: 200,
      height: 200,
    })
  })
  it("is nothing when there is no room", () => {
    expect(artworkRect({ kind: "hidden" }, area)).toBeNull()
    expect(artworkRect({ kind: "contained", height: 10 }, area)).toBeNull()
  })
})

describe("artworkMorph", () => {
  it("brings the middle of the artwork onto the middle of the thumbnail", () => {
    const from = { x: 0, y: 0, width: 440, height: 400 }
    const morph = artworkMorph(from, { x: 32, y: 24 })
    expect(morph.scale).toBeCloseTo(0.1)
    expect(from.x + from.width / 2 + morph.translateX).toBe(54)
    expect(from.y + from.height / 2 + morph.translateY).toBe(46)
  })
})
