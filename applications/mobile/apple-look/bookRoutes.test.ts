// LOFI-FORK: the addresses of the book pages (see FORK.md).
import { describe, expect, it } from "vitest"

import { bookGroupHref, bookHref, shelfHref } from "./bookRoutes"

describe("links to book pages", () => {
  it("open in Home, as Books has no other tab", () => {
    expect(bookHref("7")).toEqual({
      pathname: "/podcasts/(tabs)/(home)/book/[uuid]",
      params: { uuid: "7" },
    })
    expect(shelfHref("on-device")).toEqual({
      pathname: "/podcasts/(tabs)/(home)/shelf/[type]",
      params: { type: "on-device" },
    })
    expect(bookGroupHref("series", "2")).toEqual({
      pathname: "/podcasts/(tabs)/(home)/series/[uuid]",
      params: { uuid: "2" },
    })
  })
})
