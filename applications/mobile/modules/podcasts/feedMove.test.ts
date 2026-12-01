// LOFI-FORK: the podcasts section's tests (see FORK.md).
import { describe, expect, it } from "vitest"

import { movedFeedUrl, sameShowFollowed } from "./feedMove"

const show = { id: "a", feedUrl: "https://old.example.com/feed.xml" }
const other = { id: "b", feedUrl: "https://other.example.com/feed.xml" }

describe("movedFeedUrl", () => {
  it("returns the new address, normalised", () => {
    expect(
      movedFeedUrl(show, " https://NEW.example.com/feed.xml#x ", [show, other]),
    ).toBe("https://new.example.com/feed.xml")
  })

  it("reads a missing, empty, non-web or malformed value as no move", () => {
    for (const value of [
      undefined,
      null,
      42,
      "",
      "  ",
      "feed://new.example.com/f.xml",
      "ftp://new.example.com/f.xml",
      "not a link",
      "https://nodot/feed",
    ]) {
      expect(movedFeedUrl(show, value, [show])).toBeNull()
    }
  })

  it("is no move when it is the same feed under another spelling", () => {
    expect(
      movedFeedUrl(show, "http://www.old.example.com/feed.xml", [show]),
    ).toBeNull()
  })

  it("is no move when another show already has that address", () => {
    expect(
      movedFeedUrl(show, "http://www.other.example.com/feed.xml", [
        show,
        other,
      ]),
    ).toBeNull()
  })
})

describe("sameShowFollowed", () => {
  const followed = [
    { id: "a", feedUrl: "https://old.example.com/feed.xml", title: "The Show" },
    { id: "b", feedUrl: "https://other.example.com/feed.xml", title: "Other" },
  ]
  const feed = (extra: { newFeedUrl?: string; title?: string } = {}) => ({
    title: "the show ",
    episodes: [
      { guid: "old", publishedAt: 1000 },
      { guid: "new", publishedAt: 3000 },
      { guid: "mid", publishedAt: 2000 },
    ],
    ...extra,
  })

  it("is the followed show with the same title that holds the newest episode", () => {
    const guids = new Map([["a", new Set(["x", "new"])]])
    expect(sameShowFollowed(feed(), followed, guids)?.id).toBe("a")
  })

  it("is null when the same title shares no newest episode", () => {
    const guids = new Map([["a", new Set(["old", "mid"])]])
    expect(sameShowFollowed(feed(), followed, guids)).toBeNull()
  })

  it("is null when only another show holds the newest episode", () => {
    const guids = new Map([["b", new Set(["new"])]])
    expect(sameShowFollowed(feed(), followed, guids)).toBeNull()
  })

  it("is the followed show whose address the feed says it moved to", () => {
    const moved = feed({
      title: "Renamed",
      newFeedUrl: "http://www.other.example.com/feed.xml",
    })
    expect(sameShowFollowed(moved, followed, new Map())?.id).toBe("b")
  })

  it("is null for an empty feed with no move", () => {
    expect(
      sameShowFollowed(
        { title: "The Show", episodes: [] },
        followed,
        new Map(),
      ),
    ).toBeNull()
  })
})
