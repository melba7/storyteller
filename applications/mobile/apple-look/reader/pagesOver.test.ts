import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS } from "@/apple-look/lookRules"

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
      expect(readerBehind(stack(...over), "reader")).toMatchObject({
        drawn: true,
        covered: false,
      })
    }
  })

  it("stays behind the player and the player's sheets, which have the say", () => {
    for (const over of [["listen/[uuid]"], ["listen/[uuid]", "speed-menu"]]) {
      expect(readerBehind(stack(...over), "reader")).toMatchObject({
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

describe("a tap on the page beside a sheet", () => {
  const closes = (...over: string[]) =>
    readerBehind(stack(...over), "reader").closes

  it("closes the sheet that leaves the page bright, and is the reader's own without one", () => {
    expect(closes("reading-settings")).toBe(true)
    expect(closes("footnote")).toBe(true)
    expect(closes()).toBe(false)
  })

  it("is iOS's own where the page is dimmed, and nobody's under a whole page", () => {
    expect(closes("navigation-menu")).toBe(false)
    expect(closes("speed-menu")).toBe(false)
    expect(closes("listen/[uuid]")).toBe(false)
    expect(closes("reading-settings", "custom-theme/index")).toBe(false)
  })

  it("is counted on for just the sheets that iOS does not dim the page for", () => {
    const layout = SCREENS.get(join("app", "(root)", "_layout.tsx"))!
    const sheets = [
      ...layout.matchAll(
        /name="([^"]+)"\s+options=\{\{[^}]*?sheetLargestUndimmedDetentIndex: "(\w+)"/g,
      ),
    ]
    expect(sheets.length).toBeGreaterThan(5)
    for (const [, name, undimmed] of sheets)
      expect(closes(name!), name).toBe(undimmed === "last")
  })
})

describe("a sheet that the reader and the player both open", () => {
  it("lies over the reader or over the player, whichever is nearer", () => {
    expect(isOverReader(stack("sleep"), "over-0")).toBe(true)
    expect(isOverReader(stack("listen/[uuid]", "sleep"), "over-1")).toBe(false)
    expect(isOverReader(undefined, "over-0")).toBe(false)
  })
})
