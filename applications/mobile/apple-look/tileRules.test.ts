// LOFI-FORK: how many covers stand beside each other, and how wide they are (see
// apple-look/tileRules.ts, FORK.md).
import { describe, expect, it } from "vitest"

import { DOWNLOAD, END_OUT } from "@/modules/podcasts/episodeRowSize"

import { type Room, halvesOf } from "./foldRules"
import { BUTTON, SPACE } from "./look"
import {
  type GridKind,
  PLAY_LINE,
  type TileKind,
  cellStyle,
  gridFrame,
  playLineWords,
  shelfTile,
} from "./tileRules"

const room = (width: number, height: number, left = 0, right = 0): Room => ({
  width,
  height,
  left,
  right,
})

const CLOSED = room(466, 678, 0, 84)
const OPEN = room(951, 669, 0, 84)
const UPRIGHT = room(669, 951)
const IPHONE = room(430, 932)
const CLOSED_SIDE = room(678, 466, 84)
const IPHONE_SIDE = room(874, 402, 62, 62)
const SPLIT_LEFT = room(470, 669, 84)
const HALVES = halvesOf(OPEN, 475.5)

const flat = { bigWords: false, bent: false }

describe("a grid", () => {
  const columns = (kind: GridKind) => (at: Room) =>
    gridFrame(kind, at, flat).columns

  it("has as many covers beside each other as the design says", () => {
    const phones = [CLOSED, OPEN, UPRIGHT, IPHONE, SPLIT_LEFT]
    expect(phones.map(columns("shows"))).toEqual([2, 4, 3, 2, 2])
    expect(phones.map(columns("books"))).toEqual([3, 6, 4, 3, 3])
    expect(phones.map(columns("tiles"))).toEqual([2, 4, 3, 2, 2])
  })

  it("goes by the same width of a cover on a phone that lies", () => {
    expect([CLOSED_SIDE, IPHONE_SIDE].map(columns("shows"))).toEqual([3, 4])
    expect([CLOSED_SIDE, IPHONE_SIDE].map(columns("books"))).toEqual([4, 6])
  })

  it("has the cells of Apple's own grids", () => {
    const cell = (at: Room) => gridFrame("shows", at, flat).cell
    expect(cell(CLOSED)).toBeCloseTo(165, 0)
    expect(cell(OPEN)).toBeCloseTo(186.7, 0)
    expect(cell(UPRIGHT)).toBeCloseTo(201.7, 0)
    expect(cell(IPHONE)).toBeCloseTo(189, 0)
  })

  it("fills the content's width and is never a hair too wide for it", () => {
    for (const at of [CLOSED, OPEN, UPRIGHT, IPHONE, CLOSED_SIDE, SPLIT_LEFT]) {
      for (const kind of ["shows", "books", "tiles"] as const) {
        for (const bent of [false, true]) {
          const grid = gridFrame(kind, at, { bigWords: false, bent })
          const cells = Array.from({ length: grid.columns }, (_, column) => {
            const { width, marginLeft } = cellStyle(grid, column)
            return width + marginLeft
          })
          const used = cells.reduce((sum, one) => sum + one, 0)
          const width = at.width - grid.left - grid.right
          expect(used).toBeLessThanOrEqual(width)
          expect(width - used).toBeLessThan(grid.columns / 3 + 0.01)
        }
      }
    }
  })

  it("keeps the fold free while the phone is half folded", () => {
    const bent = { bigWords: false, bent: true }
    const grid = gridFrame("shows", OPEN, bent)
    // The covers stand under the page's heading and end where its lines end.
    expect(grid).toMatchObject({ columns: 4, left: 36, right: 120 })
    const leftPair = grid.left + 2 * grid.cell + grid.gap
    expect(leftPair).toBeLessThanOrEqual(475.5 - 16)
    expect(leftPair + grid.middle).toBeCloseTo(475.5 + 16, 0)
    // As many covers as on the flat phone: they only move aside.
    expect(gridFrame("books", OPEN, bent).columns).toBe(6)
    // On its other side the strip is at the left.
    const turned = gridFrame("shows", room(951, 669, 84), bent)
    expect(turned).toMatchObject({ cell: grid.cell, left: 120, right: 36 })
    expect(turned.left + 2 * turned.cell + turned.gap).toBeCloseTo(459.5, 0)
    // Upright the fold lies, and a page scrolls over it.
    expect(gridFrame("shows", UPRIGHT, bent)).toEqual(
      gridFrame("shows", UPRIGHT, flat),
    )
  })

  it("has an even number of covers wherever the fold runs through it", () => {
    for (let text = 0; text < 2; text += 1)
      for (const kind of ["shows", "books", "tiles"] as const) {
        const grid = gridFrame(kind, OPEN, { bent: false, bigWords: text > 0 })
        expect(grid.columns % 2).toBe(0)
      }
  })

  it("stands in one half with covers that can still be read", () => {
    for (const half of [HALVES.left, HALVES.right]) {
      expect(gridFrame("shows", half, flat).columns).toBe(2)
      expect(gridFrame("shows", half, { ...flat, bent: true }).middle).toBe(16)
      expect(gridFrame("books", half, flat).cell).toBeGreaterThan(104)
    }
  })

  it("has fewer covers beside each other when the text is very large", () => {
    const big = { bigWords: true, bent: false }
    expect(gridFrame("shows", UPRIGHT, big).columns).toBe(2)
    expect(gridFrame("books", CLOSED, big).columns).toBe(2)
    expect(gridFrame("shows", OPEN, big).columns).toBe(2)
    // One cover alone would fill the closed phone.
    expect(gridFrame("shows", CLOSED, big).columns).toBe(2)
    expect(gridFrame("tiles", CLOSED, big).columns).toBe(1)
  })
})

describe("a row that scrolls sideways", () => {
  const width = (kind: TileKind, at: Room) =>
    shelfTile(kind, at, { bigWords: false }).width
  const phones = [CLOSED, OPEN, UPRIGHT, IPHONE]

  // Apple's own numbers, and how far a tile may be from them to stand in the page's columns.
  it.each([
    ["show", 8, [162, 193.8, 205, 186.3]],
    ["book", 5, [108, 129, 137, 124]],
    ["card", 2.5, [247.3, 263.5, 277.6, 283]],
    ["row", 15, [336, 404, 422, 384.3]],
  ] as const)("has tiles of about Apple's width: %s", (kind, off, widths) => {
    phones.forEach((at, index) => {
      expect(Math.abs(width(kind, at) - widths[index]!)).toBeLessThan(off)
    })
  })

  it("stands in the columns of the grid above it", () => {
    for (const at of [...phones, SPLIT_LEFT, HALVES.left, HALVES.right]) {
      const { cell, gap } = gridFrame("shows", at, flat)
      expect(width("show", at)).toBe(cell)
      expect(width("row", at)).toBe(2 * cell + gap)
    }
  })

  it("shows the whole cover of a featured show, as wide as a big card", () => {
    for (const at of [...phones, SPLIT_LEFT, CLOSED_SIDE]) {
      const feature = shelfTile("feature", at, { bigWords: false })
      expect(feature.height).toBe(feature.width)
      expect(feature.width).toBe(width("card", at))
    }
  })

  it("lets no tile lie on the fold while the phone is half folded", () => {
    // The strip is at the left when the open phone is turned to its other side.
    for (const at of [OPEN, room(951, 669, 84)])
      for (const kind of ["show", "book", "card", "feature", "row"] as const) {
        const bent = shelfTile(kind, at, { bigWords: false, bent: true })
        // The fold is in the middle of a gap, so of every gap that stands there at rest.
        const tiles = (475.5 - (at.left + 36) + bent.gap / 2) / bent.step
        expect(Math.abs(tiles - Math.round(tiles)) * bent.step).toBeLessThan(1)
      }
    // What is under the cards does not move.
    const card = (bent: boolean) =>
      shelfTile("card", OPEN, { bigWords: false, bent })
    expect(card(true).height).toBe(card(false).height)
  })

  it("stays as it is where the fold does not run through it", () => {
    for (const at of [CLOSED, UPRIGHT, IPHONE, HALVES.left, HALVES.right])
      for (const kind of ["show", "book", "card", "feature", "row"] as const)
        expect(shelfTile(kind, at, { bigWords: false, bent: true }).step).toBe(
          shelfTile(kind, at, { bigWords: false }).step,
        )
  })

  it("has books as high as the shows of the other half", () => {
    for (const at of phones)
      expect(shelfTile("book", at, { bigWords: false }).height).toBe(
        shelfTile("show", at, { bigWords: false }).height,
      )
  })

  it("lets the next tile look in", () => {
    for (const at of [...phones, SPLIT_LEFT, CLOSED_SIDE, IPHONE_SIDE])
      for (const kind of ["show", "card"] as const) {
        const { step } = shelfTile(kind, at, { bigWords: false })
        const from = at.left + 20
        const run = at.width - from
        // The last whole tile ends before the edge of the glass, and another one follows.
        expect(run % step).toBeGreaterThan(0)
      }
  })

  it("has room at an episode's foot for the pill, the download's sign and the dots", () => {
    // The widest usual pill, with Mo's larger bold letters: the symbol, the bar and "2h 41m".
    const pill = 9.5 + 14.4 + 6.5 + 24 + 6.5 + 55 + 12
    const dots = BUTTON.touch - END_OUT
    const free = (at: Room) => [
      width("card", at) - 2 * SPACE.insideCard - pill - dots,
      width("row", at) - 90 - SPACE.besidePicture - pill - dots,
    ]
    for (const at of [...phones, HALVES.left, HALVES.right])
      for (const left of free(at)) expect(left).toBeGreaterThan(BUTTON.touch)
    // On a phone that lies a card is narrower: the sign's square gives way there, not the sign.
    for (const at of [CLOSED_SIDE, IPHONE_SIDE])
      for (const left of free(at)) expect(left).toBeGreaterThan(DOWNLOAD.size)
  })

  it("stays low on a phone that lies", () => {
    for (const at of [CLOSED_SIDE, IPHONE_SIDE]) {
      expect(
        shelfTile("show", at, { bigWords: false }).height,
      ).toBeLessThanOrEqual(at.height * 0.35)
      expect(
        shelfTile("card", at, { bigWords: false }).height,
      ).toBeLessThanOrEqual(300)
    }
  })

  it("has wider covers when the text is very large", () => {
    for (const at of phones)
      expect(shelfTile("show", at, { bigWords: true }).width).toBeGreaterThan(
        shelfTile("show", at, { bigWords: false }).width,
      )
  })
})

describe("the line under a cover with a round button at its end", () => {
  /** What a line of 20 has over its capitals: letters of 15 at the text size of Mo's phone. */
  const OVER_CAPITALS = 4.7

  it("gives a finger 44 that end over the title's letters and leave the cover alone", () => {
    const title = SPACE.underCover + PLAY_LINE.height + PLAY_LINE.title
    expect(title + OVER_CAPITALS).toBeGreaterThan(BUTTON.touch - 0.5)
    // The title stands about 10 lower than under a line without a button.
    expect(title - (SPACE.underCover + 18 + 1)).toBeLessThanOrEqual(11)
  })

  it("keeps its words clear of the disc", () => {
    expect(playLineWords(165)).toBe(129)
    const covers = (at: Room, kind: TileKind) => shelfTile(kind, at, flat).width
    // "12h left" and "Waiting" with its small ring are 54 and 71 wide.
    for (const at of [CLOSED, OPEN, UPRIGHT, IPHONE, CLOSED_SIDE, SPLIT_LEFT])
      expect(playLineWords(covers(at, "book"))).toBeGreaterThan(71)
  })
})
