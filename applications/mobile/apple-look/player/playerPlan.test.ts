import { describe, expect, it } from "vitest"

import {
  PAUSED,
  type PlayerContent,
  type PlayerWindow,
  ROW,
  lastRowPlaces,
  playerPlan,
  titleLinesFor,
  transportPlaces,
} from "@/apple-look/player/playerPlan"

const none = { top: 0, bottom: 0, left: 0, right: 0 }

/** Mo's iPhone Duo in every position, and an iPhone. */
const WINDOWS = {
  closed: {
    width: 466,
    height: 678,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  closedSide: {
    width: 678,
    height: 466,
    insets: { ...none, bottom: 21, left: 84 },
    strip: "leading",
    bent: false,
    fontScale: 1.118,
  },
  closedSideRight: {
    width: 678,
    height: 466,
    insets: { ...none, bottom: 21, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  open: {
    width: 951,
    height: 669,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: false,
    fontScale: 1.118,
  },
  openTall: {
    width: 669,
    height: 951,
    insets: { ...none, top: 58, bottom: 21 },
    strip: null,
    bent: false,
    fontScale: 1.118,
  },
  half: {
    width: 951,
    height: 669,
    insets: { ...none, right: 84 },
    strip: "trailing",
    bent: true,
    fontScale: 1.118,
  },
  halfTall: {
    width: 669,
    height: 951,
    insets: { ...none, top: 58, bottom: 21 },
    strip: null,
    bent: true,
    fontScale: 1.118,
  },
  splitLeft: {
    width: 471,
    height: 669,
    insets: { ...none, left: 84 },
    strip: "leading",
    bent: false,
    fontScale: 1.118,
  },
  iphone: {
    width: 402,
    height: 874,
    insets: { ...none, top: 62, bottom: 34 },
    strip: null,
    bent: false,
    fontScale: 1,
  },
  iphoneSide: {
    width: 874,
    height: 402,
    insets: { ...none, bottom: 21, left: 62, right: 62 },
    strip: null,
    bent: false,
    fontScale: 1,
  },
} as const satisfies Record<string, PlayerWindow>

const PODCAST: PlayerContent = { titleLines: 2, shape: 1, middle: ROW.volume }
const names = Object.keys(WINDOWS) as (keyof typeof WINDOWS)[]

/** What the words and the controls take, from the top of the block to its foot. */
function blockHeight(name: keyof typeof WINDOWS, content = PODCAST) {
  const plan = playerPlan(WINDOWS[name], content)
  const scale = Math.min(1.4, WINDOWS[name].fontScale)
  const lines = Math.min(plan.titleLines, content.titleLines)
  return (
    (17.88 + 25.04 * lines + 25.04) * scale +
    (ROW.track + ROW.times - ROW.timesOver) +
    (plan.gaps.buttons + ROW.buttons) +
    (content.middle > 0 ? plan.gaps.middle + content.middle : 0) +
    (plan.gaps.row + ROW.last)
  )
}

describe("the player's plan", () => {
  it("has Apple's picture on the closed and on the open phone", () => {
    // Apple's title has one line.
    const one = { ...PODCAST, titleLines: 1 }
    const closed = playerPlan(WINDOWS.closed, one).picture
    expect(closed?.width).toBeGreaterThan(284)
    expect(closed?.width).toBeLessThan(296)
    expect((closed?.width ?? 0) * PAUSED).toBeGreaterThan(207)
    expect((closed?.width ?? 0) * PAUSED).toBeLessThan(217)
    const tall = playerPlan(WINDOWS.openTall, one).picture
    expect(tall?.width).toBeGreaterThan(470)
    expect(tall?.width).toBeLessThan(500)
    // A second line takes its height from the picture.
    expect(playerPlan(WINDOWS.closed, PODCAST).picture?.width).toBeCloseTo(
      (closed?.width ?? 0) - 25.04 * 1.118,
      1,
    )
  })

  it("keeps everything on the glass and clear of iOS's strip", () => {
    for (const name of names) {
      const window = WINDOWS[name]
      const { picture, block, panel } = playerPlan(window, PODCAST)
      const left = window.insets.left
      const right = window.width - window.insets.right
      expect(picture, name).not.toBeNull()
      if (!picture) continue
      expect(picture.x - picture.width / 2, name).toBeGreaterThanOrEqual(left)
      expect(picture.x + picture.width / 2, name).toBeLessThanOrEqual(right)
      expect(picture.y - picture.height / 2, name).toBeGreaterThanOrEqual(16)
      expect(block.left, name).toBeGreaterThanOrEqual(left)
      expect(block.left + block.width, name).toBeLessThanOrEqual(right)
      expect(block.bottom, name).toBeGreaterThanOrEqual(8)
      expect(panel.top + panel.height, name).toBeLessThanOrEqual(window.height)
      expect(panel.height, name).toBeGreaterThan(280)
    }
  })

  it("never lays the picture under the words", () => {
    for (const name of names) {
      const window = WINDOWS[name]
      const { beside, picture, block } = playerPlan(window, PODCAST)
      if (!picture) continue
      if (beside) {
        expect(picture.x + picture.width / 2, name).toBeLessThan(block.left)
      } else {
        const top = window.height - block.bottom - blockHeight(name)
        expect(picture.y + picture.height / 2, name).toBeLessThan(top - 20)
      }
    }
  })

  it("gives the block room from the top of the glass to its foot", () => {
    for (const name of names) {
      const { block } = playerPlan(WINDOWS[name], PODCAST)
      const top = WINDOWS[name].height - block.bottom - blockHeight(name)
      expect(top, name).toBeGreaterThanOrEqual(8)
    }
  })

  it("lays nothing on a fold that runs down the page", () => {
    for (const name of ["open", "half"] as const) {
      const { beside, picture, block, panel } = playerPlan(
        WINDOWS[name],
        PODCAST,
      )
      expect(beside).toBe(true)
      expect((picture?.x ?? 0) + (picture?.width ?? 0) / 2).toBeLessThan(451)
      expect(panel.left + panel.width).toBeLessThan(451)
      expect(block.left).toBeGreaterThan(500)
      // Each stands in the middle of its half.
      expect(picture?.x).toBeCloseTo(475.5 / 2, 0)
      expect(block.left + block.width / 2).toBeCloseTo((475.5 + 867) / 2, 0)
    }
  })

  it("keeps the picture over a fold that lies across, once it is bent", () => {
    const { picture } = playerPlan(WINDOWS.halfTall, PODCAST)
    expect((picture?.y ?? 0) + (picture?.height ?? 0) / 2).toBeLessThan(460)
  })

  it("does not move the block when a panel opens or the title gets longer", () => {
    for (const name of ["closed", "openTall", "iphone"] as const) {
      const short = playerPlan(WINDOWS[name], { ...PODCAST, titleLines: 1 })
      const long = playerPlan(WINDOWS[name], PODCAST)
      expect(short.block.bottom, name).toBe(long.block.bottom)
      expect(short.block.left, name).toBe(long.block.left)
    }
  })

  it("makes the picture smaller for text at its largest, and not the controls", () => {
    for (const name of names) {
      const window = { ...WINDOWS[name], fontScale: 3 }
      const plan = playerPlan(window, PODCAST)
      expect(plan.block.width, name).toBe(
        playerPlan(WINDOWS[name], PODCAST).block.width,
      )
      expect(plan.picture?.height ?? 0, name).toBeGreaterThan(200)
    }
  })

  it("lets a book's cover be higher than it is wide", () => {
    const book = { ...PODCAST, shape: 2 / 3 }
    for (const name of names) {
      const { picture } = playerPlan(WINDOWS[name], book)
      expect(picture, name).not.toBeNull()
      if (!picture) continue
      expect(picture.width / picture.height, name).toBeCloseTo(2 / 3, 5)
    }
  })

  it("puts Close and the menu under the clock in the strip", () => {
    expect(playerPlan(WINDOWS.closed, PODCAST).corner).toEqual({
      x: 418,
      close: 198,
      menu: 258,
    })
    expect(playerPlan(WINDOWS.open, PODCAST).corner).toEqual({
      x: 903,
      close: 148,
      menu: 208,
    })
    expect(playerPlan(WINDOWS.splitLeft, PODCAST).corner?.x).toBe(48)
    expect(playerPlan(WINDOWS.closedSide, PODCAST).corner?.close).toBe(106)
    expect(playerPlan(WINDOWS.closedSideRight, PODCAST).corner?.close).toBe(48)
    // Without a strip there is the grey bar, and on a phone on its side a corner.
    expect(playerPlan(WINDOWS.openTall, PODCAST).corner).toBeNull()
    expect(playerPlan(WINDOWS.openTall, PODCAST).grabber).toBe(22)
    expect(playerPlan(WINDOWS.iphoneSide, PODCAST).corner?.menu).toBeNull()
  })
})

describe("the rows of the block", () => {
  it("keeps a finger's width between two buttons", () => {
    for (const width of [242, 288, 320, 342, 513]) {
      const places = transportPlaces(width)
      expect(places).toHaveLength(5)
      places.slice(1).forEach((place, index) => {
        expect(place - (places[index] ?? 0)).toBeGreaterThanOrEqual(43.9)
      })
      expect(places[4]).toBeLessThanOrEqual(width / 2 - 22)
    }
  })

  it("stands the last row's ends under the speed and the sleep timer", () => {
    const over = transportPlaces(342)
    for (const count of [3, 4, 5]) {
      const under = lastRowPlaces(342, count)
      expect(under[0]).toBe(over[0])
      expect(under.at(-1)).toBeCloseTo(over[4] ?? 0, 5)
    }
    expect(lastRowPlaces(342, 1)).toEqual([0])
  })
})

describe("a title before it is drawn", () => {
  it("is guessed by its length", () => {
    expect(titleLinesFor("Episode 12", 342, 1.118)).toBe(1)
    expect(
      titleLinesFor(
        "How the longest bridge of the north was built in nine months",
        342,
        1.118,
      ),
    ).toBeGreaterThan(1)
  })
})
