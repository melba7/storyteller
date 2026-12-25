import { describe, expect, it } from "vitest"

import { isOverReader, readerBehind } from "./pagesOver"

/** The app's stack with the reader and these pages over it. */
const stack = (...over: string[]) => ({
  routes: [
    {
      name: "(root)",
      key: "root",
      state: {
        routes: [
          { name: "podcasts", key: "tabs", state: { routes: [] } },
          { name: "read/[uuid]", key: "reader" },
          ...over.map((name, at) => ({ name, key: `over-${at}` })),
        ],
      },
    },
  ],
})

describe("the reader's page behind other pages", () => {
  it("is drawn in front and behind its own sheets", () => {
    for (const over of [[], ["navigation-menu"], ["reading-settings"]]) {
      expect(readerBehind(stack(...over), "reader")).toEqual({
        drawn: true,
        covered: false,
      })
    }
  })

  it("stays behind the player and the player's sheets, which have the say", () => {
    for (const over of [["listen/[uuid]"], ["listen/[uuid]", "speed-menu"]]) {
      expect(readerBehind(stack(...over), "reader")).toEqual({
        drawn: true,
        covered: true,
      })
    }
  })

  it("is put away when another page of the app or another reader comes", () => {
    const over = ["listen/[uuid]", "read/[uuid]"]
    expect(readerBehind(stack(...over), "reader").drawn).toBe(false)
    expect(readerBehind(stack("book/[uuid]"), "reader").drawn).toBe(false)
  })

  it("is drawn as long as nobody knows the stack", () => {
    expect(readerBehind(undefined, "reader").drawn).toBe(true)
  })
})

describe("a sheet that the reader and the player both open", () => {
  it("lies over the reader or over the player, whichever is nearer", () => {
    expect(isOverReader(stack("sleep"), "over-0")).toBe(true)
    expect(isOverReader(stack("listen/[uuid]", "sleep"), "over-1")).toBe(false)
    expect(isOverReader(undefined, "over-0")).toBe(false)
  })
})
