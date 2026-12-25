import { describe, expect, it } from "vitest"

import {
  lastTabSegments,
  rememberTabFrom,
  resetLastTab,
  tabsAreBare,
} from "./lastTab"
import { tabBase } from "./routes"

describe("lastTab", () => {
  it("starts in Home", () => {
    resetLastTab()
    expect(tabBase(lastTabSegments())).toBe("/podcasts/(tabs)/(home)")
  })

  it("remembers the tab the segments are in", () => {
    resetLastTab()
    rememberTabFrom(["podcasts", "(tabs)", "(library)", "show", "[id]"])
    expect(tabBase(lastTabSegments())).toBe("/podcasts/(tabs)/(library)")
  })

  it("keeps the last tab while the player (no tab in the segments) is up", () => {
    resetLastTab()
    rememberTabFrom(["podcasts", "(tabs)", "(search)"])
    rememberTabFrom(["podcasts", "player"])
    expect(tabBase(lastTabSegments())).toBe("/podcasts/(tabs)/(search)")
  })

  it("knows when a reader, a player or a sheet lies over the tabs", () => {
    resetLastTab()
    rememberTabFrom(["podcasts", "(tabs)", "(library)", "books"])
    expect(tabsAreBare()).toBe(true)
    for (const over of [
      ["read", "[uuid]"],
      ["listen", "[uuid]"],
      ["podcasts", "player"],
      ["podcasts", "account", "sounds"],
    ]) {
      rememberTabFrom(over)
      expect(tabsAreBare()).toBe(false)
    }
  })

  it("follows a change of tab", () => {
    resetLastTab()
    rememberTabFrom(["podcasts", "(tabs)", "(new)"])
    rememberTabFrom(["podcasts", "(tabs)", "(library)"])
    expect(tabBase(lastTabSegments())).toBe("/podcasts/(tabs)/(library)")
  })
})
