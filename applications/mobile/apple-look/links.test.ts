// LOFI-FORK: where links into the app lead (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { rememberTabFrom, resetLastTab } from "@/modules/podcasts/lastTab"

import { halfOfLink, intoTabs } from "./links"

const HOME = "/podcasts/(tabs)/(home)"

describe("intoTabs", () => {
  beforeEach(resetLastTab)

  it("leads upstream's book pages into the tabs", () => {
    expect(intoTabs("storyteller:///book/7?from=x")).toBe(
      `${HOME}/book/7?from=x`,
    )
    expect(intoTabs("/shelf/on-device")).toBe(`${HOME}/shelf/on-device`)
    expect(intoTabs("storyteller://author/3")).toBe(`${HOME}/author/3`)
  })

  it("opens a book in the tab one is in", () => {
    rememberTabFrom(["podcasts", "(tabs)", "(library)"])
    expect(intoTabs("/book/7")).toBe("/podcasts/(tabs)/(library)/book/7")
  })

  it("takes the bare address of the app for Books' Home", () => {
    for (const path of ["/", "storyteller://", "storyteller:///"]) {
      expect(intoTabs(path)).toBe(`${HOME}/books`)
    }
    expect(intoTabs("/search")).toBe("/podcasts/(tabs)/(search)/books")
  })

  it("leads to the account sheet, where the settings are", () => {
    expect(intoTabs("storyteller:///settings")).toBe("/podcasts/account")
    expect(intoTabs("/server?token=1")).toBe("/podcasts/account/server?token=1")
    expect(intoTabs("/listening-stats")).toBe("/podcasts/account/stats")
  })

  it("leaves every other address alone, and an answer the router skips", () => {
    for (const path of [
      "",
      "storyteller:///listen/7",
      "/read/7",
      "/notification.click",
      `${HOME}/show/1`,
    ]) {
      expect(intoTabs(path)).toBe(path)
    }
  })
})

describe("halfOfLink", () => {
  it("knows a page's half by its address", () => {
    expect(halfOfLink(`${HOME}/books`)).toBe("books")
    expect(halfOfLink(`${HOME}/book/7?x=1`)).toBe("books")
    expect(halfOfLink(`storyteller://${HOME}/series/2`)).toBe("books")
    expect(halfOfLink(HOME)).toBe("podcasts")
    expect(halfOfLink(`${HOME}/bookmarks`)).toBe("podcasts")
    expect(halfOfLink(`${HOME}/show/1`)).toBe("podcasts")
  })

  it("says nothing of a page above the tabs", () => {
    expect(halfOfLink("/listen/7")).toBeNull()
    expect(halfOfLink("/podcasts/account")).toBeNull()
  })
})
