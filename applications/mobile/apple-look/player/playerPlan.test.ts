import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  type DrawnTitle,
  HEADING_ROW,
  PAUSED,
  type PlayerContent,
  type PlayerWindow,
  ROW,
  SKIP_AD,
  UNDER_HEAD,
  drawnTitle,
  headHeight,
  lastRowPlaces,
  listRoom,
  playerPlan,
  titleLinesFor,
  titleLinesIn,
  transportPlaces,
  wordsRoom,
} from "@/apple-look/player/playerPlan"
import { WINDOWS } from "@/apple-look/player/playerWindows.fixture"
import { orderRowHeight } from "@/modules/podcasts/playerFrame"

const PODCAST: PlayerContent = { titleLines: 2, shape: 1, middle: true }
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
    (content.middle ? plan.gaps.middle + ROW.middle : 0) +
    (plan.gaps.row + ROW.last)
  )
}

describe("the player's plan", () => {
  it("has Apple's picture on the closed and on the open phone", () => {
    // Apple's title has one line.
    const one = { ...PODCAST, titleLines: 1 }
    const closed = playerPlan(WINDOWS.closed, one).picture
    expect(closed?.width).toBeGreaterThan(270)
    expect(closed?.width).toBeLessThan(296)
    expect((closed?.width ?? 0) * PAUSED).toBeGreaterThan(197)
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

  it("and all that a finger has to hit under it, also with a panel open", () => {
    for (const titleLines of [1, 2]) {
      const window = WINDOWS.halfTall
      const plan = playerPlan(window, { ...PODCAST, titleLines })
      const high = blockHeight("halfTall", { ...PODCAST, titleLines })
      expect(window.height - plan.block.bottom - high).toBeGreaterThan(495)
      expect(plan.apart).toBe(true)
      expect(plan.panel.top + plan.panel.height).toBeLessThan(456)
    }
    // Flat, a panel is as long as the room over the track, and its head says the words.
    const flat = playerPlan(WINDOWS.openTall, PODCAST)
    expect(flat.apart).toBe(false)
    expect(flat.panel.height).toBeGreaterThan(500)
  })

  it("has almost five rows of the queue on the closed phone", () => {
    const { panel } = playerPlan(WINDOWS.closed, PODCAST)
    const { fontScale } = WINDOWS.closed
    const list = panel.height - headHeight(fontScale) - HEADING_ROW
    expect(list / orderRowHeight(fontScale)).toBeGreaterThan(4.7)
    expect(list / orderRowHeight(fontScale)).toBeLessThan(5)
  })

  it("begins the list of every panel beside the words at one place, under one head", () => {
    const { panel } = playerPlan(WINDOWS.open, PODCAST)
    const { fontScale } = WINDOWS.open
    const list = listRoom(panel, fontScale)
    expect(list.top).toBe(panel.top + headHeight(fontScale) + UNDER_HEAD)
    expect(list.top + list.height).toBe(panel.top + panel.height)
    expect(list.width).toBe(panel.width)
    // Half folded, nothing beside the fold moves.
    expect(
      listRoom(playerPlan(WINDOWS.half, PODCAST).panel, fontScale),
    ).toEqual(list)
  })

  it("does not move the block when a panel opens or the title gets longer", () => {
    for (const name of ["closed", "openTall", "halfTall", "iphone"] as const) {
      const short = playerPlan(WINDOWS[name], { ...PODCAST, titleLines: 1 })
      const long = playerPlan(WINDOWS[name], PODCAST)
      expect(short.block, name).toEqual(long.block)
      expect(short.gaps, name).toEqual(long.gaps)
    }
  })

  it("puts everything of a book where it is for an episode", () => {
    for (const name of names) {
      const episode = playerPlan(WINDOWS[name], PODCAST)
      const book = playerPlan(WINDOWS[name], { ...PODCAST, shape: 2 / 3 })
      expect(book.block, name).toEqual(episode.block)
      expect(book.gaps, name).toEqual(episode.gaps)
      expect(book.picture?.x, name).toBe(episode.picture?.x)
      expect(book.picture?.y, name).toBe(episode.picture?.y)
    }
  })

  it("has the last row of an iPhone Duo as near to the edge as Apple's", () => {
    for (const name of [
      "closed",
      "openTall",
      "halfTall",
      "splitLeft",
    ] as const) {
      const { block } = playerPlan(WINDOWS[name], PODCAST)
      expect(block.bottom + ROW.last / 2, name).toBe(44)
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

describe("the cover beside the controls of the open phone", () => {
  const BOOK = { ...PODCAST, shape: 2 / 3 }
  /** Where the block begins and ends, from the top of the glass. */
  function blockAt(window: PlayerWindow, content: PlayerContent) {
    const plan = playerPlan(window, content)
    const scale = Math.min(1.4, window.fontScale)
    const lines = Math.min(plan.titleLines, content.titleLines)
    const high =
      (17.88 + 25.04 * lines + 25.04) * scale +
      (ROW.track + ROW.times - ROW.timesOver) +
      (plan.gaps.buttons + ROW.buttons) +
      (content.middle ? plan.gaps.middle + ROW.middle : 0) +
      (plan.gaps.row + ROW.last)
    const foot = window.height - plan.block.bottom
    return { plan, top: foot - high, foot }
  }

  it("stands over the words, 96 high, from the title's left edge", () => {
    for (const name of ["open", "half"] as const) {
      for (const [content, width] of [
        [PODCAST, 96],
        [BOOK, 64],
      ] as const) {
        const { plan, top } = blockAt(WINDOWS[name], content)
        expect(plan.cover).toMatchObject({ left: plan.block.left, height: 96 })
        expect(plan.cover?.width, name).toBeCloseTo(width, 5)
        expect((plan.cover?.top ?? 0) + 96, name).toBeCloseTo(top - 16, 5)
      }
    }
  })

  it("and leaves the controls where they are without a panel, 28 under the middle", () => {
    for (const name of ["open", "half"] as const) {
      for (const titleLines of [1, 2]) {
        const { plan, top, foot } = blockAt(WINDOWS[name], {
          ...PODCAST,
          titleLines,
        })
        const middle = plan.picture?.y ?? 0
        expect(middle).toBe(669 / 2)
        expect((top + foot) / 2, name).toBeCloseTo(middle + 28, 5)
        // With the cover they are as far over it.
        const cover = plan.cover?.top ?? 0
        expect((cover + foot) / 2, name).toBeCloseTo(middle - 28, 5)
      }
    }
  })

  it("stays on the page with every title and text size, clear of the strip and of a message", () => {
    // "Removed from Up Next · Undo" on two lines, 8 over the last row.
    const message = 8 + 72
    for (const name of ["open", "half"] as const) {
      for (const fontScale of [0.8, 1, 1.118, 1.2, 1.4, 3]) {
        for (const titleLines of [1, 2]) {
          for (const shape of [1, 2 / 3]) {
            const window = { ...WINDOWS[name], fontScale }
            const at = `${name}, text ${fontScale}, ${titleLines} lines`
            const { plan, foot } = blockAt(window, {
              ...PODCAST,
              titleLines,
              shape,
            })
            const { cover, block } = plan
            expect(cover?.height, at).toBe(96)
            if (!cover) continue
            expect(cover.top, at).toBeGreaterThanOrEqual(plan.panel.top)
            expect(cover.left + cover.width, at).toBeLessThanOrEqual(
              window.width - window.insets.right - 36,
            )
            expect(block.bottom, at).toBeGreaterThanOrEqual(36)
            expect(cover.top + cover.height, at).toBeLessThan(
              foot - ROW.last - message,
            )
          }
        }
      }
    }
  })

  it("gets smaller where the height is short, and then gives way to the panel's head", () => {
    const height = (high: number, fontScale: number, titleLines = 2) =>
      playerPlan(
        { ...WINDOWS.open, height: high, fontScale },
        { ...PODCAST, titleLines },
      )
    const small = height(610, 1.118).cover
    expect(small?.height).toBeGreaterThanOrEqual(72)
    expect(small?.height).toBeLessThan(96)
    expect(small?.top).toBeGreaterThanOrEqual(36)
    // A longer title makes it no smaller.
    expect(height(610, 1.118, 1).cover?.height).toBe(small?.height)
    // Without it the block is in the middle again.
    const none = height(600, 1.4)
    expect(none.cover).toBeNull()
    const { top, foot } = blockAt(
      { ...WINDOWS.open, height: 600, fontScale: 1.4 },
      PODCAST,
    )
    expect((top + foot) / 2).toBeCloseTo(300, 5)
  })

  it("is in the panel's head in every other window, where nothing has moved", () => {
    for (const name of names) {
      const { plan, top, foot } = blockAt(WINDOWS[name], PODCAST)
      if (name === "open" || name === "half") continue
      expect(plan.cover, name).toBeNull()
      if (plan.beside) {
        expect((top + foot) / 2, name).toBeCloseTo(plan.picture?.y ?? 0, 5)
      }
    }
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

describe("Skip Ad in the last row", () => {
  it("leaves the four middles where they are", () => {
    const { block } = playerPlan(WINDOWS.closed, PODCAST)
    const middle = block.left + block.width / 2
    const places = lastRowPlaces(block.width, 4).map((at) =>
      Math.round(middle + at),
    )
    expect(places).toEqual([64, 149, 233, 318])
  })

  it("has room for its words between the symbols beside it, in every position", () => {
    // A symbol is lit with a disc of 38 and takes a finger in 48.
    for (const name of names) {
      const { width } = playerPlan(WINDOWS[name], PODCAST).block
      const places = lastRowPlaces(width, 4)
      const step = (places[2] ?? 0) - (places[1] ?? 0)
      expect(step - SKIP_AD.widest / 2 - 38 / 2, name).toBeGreaterThan(4)
      const touch = wordsRoom(width, 4)
      expect(touch, name).toBeGreaterThanOrEqual(SKIP_AD.widest)
      expect(step - touch / 2 - 48 / 2, name).toBeGreaterThanOrEqual(-0.001)
    }
  })
})

describe("a title that was drawn", () => {
  const drawn = {
    title: "The boat that did not come",
    fontScale: 1.118,
    room: 342,
    lines: 1,
    length: 283,
  }
  const linesIn = (room: number) =>
    titleLinesIn(drawn.title, room, drawn.fontScale, drawn)

  it("keeps its one line in another width, which React Native does not tell", () => {
    // By its letters alone it would be taken for two lines on the open phone.
    expect(titleLinesFor(drawn.title, 319, 1.118)).toBe(2)
    expect(linesIn(319)).toBe(1)
    expect(linesIn(242)).toBe(2)
  })

  it("has the lines it was drawn in last, also when two drawings are told in one step", () => {
    // As an iPhone Duo opens, iOS takes its strip away for a moment: "…" stands beside the title,
    // which breaks into two lines, and is back in one before the page has heard of the two.
    const broken = { ...drawn, lines: 2, length: 290 }
    const last = [broken, { ...drawn }].reduce<DrawnTitle | null>(
      drawnTitle,
      drawn,
    )
    expect(last?.lines).toBe(1)
    // So each one is held against the one before it, and not against what the page was drawn with.
    expect(readFileSync(join(__dirname, "usePlayerPlan.ts"), "utf8")).toMatch(
      /setDrawn\(\(last\) =>\s*drawnTitle\(last, \{/,
    )
  })

  it("is not taken for a new one when it is drawn as before", () => {
    expect(drawnTitle(drawn, { ...drawn, length: 283.4 })).toBe(drawn)
  })

  it("is guessed anew when it is another one, or the text size is", () => {
    expect(titleLinesIn("Rye", 319, 1.118, drawn)).toBe(1)
    expect(titleLinesIn(drawn.title, 319, 1.5, drawn)).toBe(2)
    expect(titleLinesIn(drawn.title, 319, 1.118, null)).toBe(2)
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
