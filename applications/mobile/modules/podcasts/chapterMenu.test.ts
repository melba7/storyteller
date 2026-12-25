// LOFI-FORK: what can be done with a chapter in the player's list (see FORK.md).
import { describe, expect, it } from "vitest"

import { CHAPTER_NAME_MENU, chapterMenu } from "./chapterMenu"

const titles = (skipped: boolean) =>
  chapterMenu(skipped).layout.groups.map((group) =>
    group.map(({ title }) => title),
  )

describe("chapterMenu", () => {
  it("plays from the chapter first and then skips it", () => {
    expect(titles(false)).toEqual([["Play from Here", "Skip This Chapter"]])
    expect(chapterMenu(false).layout.top).toEqual([])
  })

  it("offers a skipped chapter not to be skipped", () => {
    expect(titles(true)).toEqual([
      ["Play from Here", "Don’t Skip This Chapter"],
    ])
  })

  it("does the same with a swipe to the left as with the menu's second entry", () => {
    for (const skipped of [false, true]) {
      const { layout, swipe } = chapterMenu(skipped)
      expect(swipe).toEqual({ ...layout.groups[0]?.[1], side: "left" })
    }
  })

  it("gives the same menu each time, so it is written once for all rows", () => {
    expect(chapterMenu(true)).toBe(chapterMenu(true))
  })
})

describe("the menu of the chapter's name under the track", () => {
  it("goes a chapter back or on, and then to all of them", () => {
    expect(
      CHAPTER_NAME_MENU.groups.map((group) => group.map(({ title }) => title)),
    ).toEqual([["Previous Chapter", "Next Chapter"], ["All Chapters"]])
  })
})
