// LOFI-FORK: the addresses of the book pages (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import { rememberTabFrom, resetLastTab } from "@/modules/podcasts/lastTab"

import { bookGroupHref, bookHref, shelfHref } from "./bookRoutes"

const LIBRARY = ["(root)", "podcasts", "(tabs)", "(library)", "books"]

describe("links to book pages", () => {
  beforeEach(resetLastTab)

  it("stay in the tab one is in", () => {
    expect(bookHref(LIBRARY, "7")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/book/[uuid]",
      params: { uuid: "7" },
    })
    expect(shelfHref(LIBRARY, "on-device")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/shelf/[type]",
      params: { type: "on-device" },
    })
    expect(bookGroupHref(LIBRARY, "series", "2")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/series/[uuid]",
      params: { uuid: "2" },
    })
  })

  it("lead from the reader into the tab one was in", () => {
    rememberTabFrom(LIBRARY)
    expect(bookHref(["(root)", "read", "[uuid]"], "7").pathname).toBe(
      "/podcasts/(tabs)/(library)/book/[uuid]",
    )
  })
})
