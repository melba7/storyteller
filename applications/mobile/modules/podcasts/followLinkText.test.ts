// LOFI-FORK: the podcasts section's links (see FORK.md).
import { describe, expect, it } from "vitest"

import { isFollowLink, searchesToo } from "./followLinkText"

describe("isFollowLink", () => {
  it("accepts an http or https feed link", () => {
    expect(isFollowLink("https://example.com/feed.xml")).toBe(true)
    expect(isFollowLink("http://example.com/rss")).toBe(true)
    expect(isFollowLink("  HTTPS://Example.com/feed \n")).toBe(true)
  })

  it("accepts an Apple Podcasts link, with or without an episode", () => {
    expect(
      isFollowLink("https://podcasts.apple.com/us/podcast/some-show/id1234567"),
    ).toBe(true)
    expect(
      isFollowLink(
        "https://podcasts.apple.com/us/podcast/some-show/id1234567?i=1000",
      ),
    ).toBe(true)
  })

  it("accepts every other spelling of a feed link that the link reader accepts", () => {
    expect(isFollowLink("feed://example.com/rss")).toBe(true)
    expect(isFollowLink("itpc://example.com/rss")).toBe(true)
    expect(isFollowLink("pcast://example.com/rss")).toBe(true)
    expect(isFollowLink("feed:https://example.com/rss")).toBe(true)
    expect(isFollowLink("//example.com/rss")).toBe(true)
    expect(isFollowLink("example.com")).toBe(true)
    expect(isFollowLink("example.com/feed.xml")).toBe(true)
    expect(isFollowLink("example.com:8080/feed")).toBe(true)
  })

  it("rejects words to search for", () => {
    expect(isFollowLink("")).toBe(false)
    expect(isFollowLink("true crime")).toBe(false)
    expect(isFollowLink("serial")).toBe(false)
    expect(isFollowLink("http")).toBe(false)
    expect(isFollowLink("feed")).toBe(false)
  })

  it("rejects a link with spaces or another scheme", () => {
    expect(isFollowLink("https://example.com/a feed")).toBe(false)
    expect(isFollowLink("ftp://example.com/feed.xml")).toBe(false)
    expect(isFollowLink("https://")).toBe(false)
    expect(isFollowLink("https://localhost")).toBe(false)
  })
})

describe("searchesToo", () => {
  it("still searches for dotted words that could also be a bare address", () => {
    for (const text of ["node.js", "Mr.Beast", "3.14", "S.W.A.T", "e.g"]) {
      expect(searchesToo(text)).toBe(true)
    }
    expect(searchesToo("example.com")).toBe(true)
  })

  it("does not search for a link with a scheme or a path", () => {
    expect(searchesToo("https://example.com")).toBe(false)
    expect(searchesToo("feed://example.com/rss")).toBe(false)
    expect(searchesToo("example.com/feed.xml")).toBe(false)
  })

  it("searches for anything that is not a link", () => {
    expect(searchesToo("true crime")).toBe(true)
  })
})
