// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type PlayerWindow,
  ROW,
  playerPlan,
} from "@/apple-look/player/playerPlan"
import { WINDOWS } from "@/apple-look/player/playerWindows.fixture"

import {
  COLUMN_WIDTH,
  HEAD,
  searchOnTwoLines,
  transcriptFrame,
} from "./transcriptFrame"

const PODCAST = { titleLines: 2, shape: 1, middle: true }

function at(window: PlayerWindow) {
  const plan = playerPlan(window, PODCAST)
  return { window, plan, frame: transcriptFrame(window, plan) }
}

const EVERY = Object.entries(WINDOWS)
const LARGE = EVERY.map(
  ([name, window]) => [`${name}, text 3`, { ...window, fontScale: 3 }] as const,
)

describe("the words", () => {
  it.each([...EVERY, ...LARGE])(
    "%s: stand clear of what iOS keeps at the sides",
    (_, window) => {
      const { text } = at(window).frame
      const { insets, width, height } = window
      expect(text.left).toBeGreaterThanOrEqual(insets.left + 20)
      expect(text.left + text.width).toBeLessThanOrEqual(
        width - insets.right - 20,
      )
      expect(text.width).toBeGreaterThan(280)
      expect(text.top + text.height).toBeLessThanOrEqual(height)
      expect(text.height).toBeGreaterThan(200)
    },
  )

  it("are one column in the middle, no wider than the eye likes", () => {
    const { text } = at(WINDOWS.iphoneSide).frame
    expect(text.width).toBe(COLUMN_WIDTH)
    expect(text.left).toBe((874 - COLUMN_WIDTH) / 2)
    expect(at({ ...WINDOWS.iphoneSide, fontScale: 1.1 }).frame.text.width).toBe(
      COLUMN_WIDTH * 1.1,
    )
  })

  it("fill a closed iPhone Duo and an iPhone between their sides", () => {
    expect(at(WINDOWS.closed).frame.text).toMatchObject({
      left: 20,
      width: 342,
    })
    expect(at(WINDOWS.iphone).frame.text).toMatchObject({
      left: 32,
      width: 338,
    })
  })

  it("take the picture's half of an open iPhone Duo, beside the player's buttons", () => {
    for (const window of [WINDOWS.open, WINDOWS.half]) {
      const { plan, frame } = at(window)
      expect(frame.block).toBe(true)
      expect(frame.bar).toBeNull()
      expect(frame.text.left + frame.text.width).toBeLessThan(951 / 2)
      expect(plan.block.left).toBeGreaterThan(951 / 2)
    }
  })

  it("stand over the fold of a phone that is half folded, and the buttons under it", () => {
    const { frame } = at(WINDOWS.halfTall)
    expect(frame.block).toBe(true)
    expect(frame.text.top + frame.text.height).toBeLessThan(951 / 2)
    // Flat it is one long column.
    expect(at(WINDOWS.openTall).frame.block).toBe(false)
  })

  it("stand still when the phone folds half", () => {
    expect(at(WINDOWS.half).frame).toEqual(at(WINDOWS.open).frame)
  })
})

describe("Close, Search and the buttons", () => {
  it("are in the strip where there is one, at the places of the player's own", () => {
    for (const window of [WINDOWS.closed, WINDOWS.open, WINDOWS.closedSide]) {
      const { plan, frame } = at(window)
      expect(frame.close).toEqual({ x: plan.corner?.x, y: plan.corner?.close })
      expect(frame.search).toEqual({ x: plan.corner?.x, y: plan.corner?.menu })
      expect(frame.title).toBeNull()
    }
  })

  it("stand in a row with the title over the words where there is none", () => {
    for (const window of [WINDOWS.iphone, WINDOWS.openTall]) {
      const { close, search, text, title } = at(window).frame
      expect(close.y).toBe(search.y)
      expect(close.y - HEAD / 2).toBeGreaterThanOrEqual(window.insets.top)
      expect(close.y + HEAD / 2).toBeLessThanOrEqual(text.top)
      expect(title?.left).toBeGreaterThanOrEqual(close.x + HEAD / 2)
      expect((title?.left ?? 0) + (title?.width ?? 0)).toBeLessThanOrEqual(
        search.x - HEAD / 2,
      )
    }
  })

  it("leave the title to the block where it stands under the fold", () => {
    const { frame } = at(WINDOWS.halfTall)
    expect(frame.block).toBe(true)
    expect(frame.title).toBeNull()
  })

  it("are in the corners of an iPhone on its side, beside the words", () => {
    const { close, search, text } = at(WINDOWS.iphoneSide).frame
    expect(close.x + HEAD / 2).toBeLessThan(text.left)
    expect(search.x - HEAD / 2).toBeGreaterThan(text.left + text.width)
  })

  it.each(EVERY)(
    "%s: play stands under the words, over the foot of the glass",
    (_, window) => {
      const { bar, text } = at(window).frame
      if (bar === null) return
      expect(bar.top).toBeGreaterThanOrEqual(text.top + text.height)
      expect(bar.top + ROW.buttons).toBeLessThanOrEqual(
        window.height - window.insets.bottom,
      )
    },
  )
})

it("on its side the closed phone has play at its foot, and the words have the height", () => {
  const { bar, text } = at(WINDOWS.closedSide).frame
  const { height, insets } = WINDOWS.closedSide
  expect(bar?.top).toBe(height - insets.bottom - ROW.buttons)
  expect(text.height).toBeGreaterThan(380)
})

describe("the search field", () => {
  it.each(EVERY)(
    "%s: covers no button, and the words begin under it",
    (_, w) => {
      const { close, field, text } = at(w).frame
      const beside =
        close.x + HEAD / 2 <= field.left ||
        close.x - HEAD / 2 >= field.left + field.width
      expect(beside).toBe(true)
      expect(field.left + field.width).toBeLessThanOrEqual(
        text.left + text.width,
      )
      expect(field.below).toBeGreaterThanOrEqual(field.top + HEAD)
    },
  )

  it("is one line in every position of an iPhone Duo, two on a narrow iPhone", () => {
    expect(searchOnTwoLines(340, 1)).toBe(false)
    expect(searchOnTwoLines(339, 1)).toBe(true)
    expect(at(WINDOWS.iphone).frame.field.twoLines).toBe(true)
    for (const name of [
      "closed",
      "closedSide",
      "open",
      "openTall",
      "half",
      "halfTall",
    ] as const) {
      expect(at(WINDOWS[name]).frame.field.twoLines, name).toBe(false)
    }
  })

  it("lies over the Search button only where the buttons stand in a row", () => {
    expect(at(WINDOWS.iphone).frame.overSearch).toBe(true)
    expect(at(WINDOWS.openTall).frame.overSearch).toBe(true)
    expect(at(WINDOWS.closed).frame.overSearch).toBe(false)
    expect(at(WINDOWS.open).frame.overSearch).toBe(false)
    expect(at(WINDOWS.iphoneSide).frame.overSearch).toBe(false)
  })

  it("and with text larger than 1.3, however wide it is", () => {
    expect(searchOnTwoLines(620, 1.3)).toBe(false)
    expect(searchOnTwoLines(620, 1.31)).toBe(true)
  })
})
