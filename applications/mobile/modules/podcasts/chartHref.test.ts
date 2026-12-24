import { describe, expect, it } from "vitest"

import { chartShowHref } from "./chartHref"

const followed = [{ id: "a", feedUrl: "https://example.com/feed.xml" }]

describe("chartShowHref", () => {
  it("opens a followed show's own page, also under another spelling", () => {
    expect(
      chartShowHref(["(new)"], followed, {
        feedUrl: "http://www.example.com/feed.xml",
        imageUrl: "https://example.com/a.jpg",
      }),
    ).toEqual({
      pathname: "/podcasts/(tabs)/(new)/show/[id]",
      params: { id: "a" },
    })
  })

  it("previews any other show and names its picture", () => {
    expect(
      chartShowHref(["(new)"], followed, {
        feedUrl: "https://other.example/feed",
        imageUrl: "https://other.example/a.jpg?s=600",
      }),
    ).toEqual({
      pathname: "/podcasts/(tabs)/(new)/preview",
      params: {
        feed: encodeURIComponent("https://other.example/feed"),
        image: encodeURIComponent("https://other.example/a.jpg?s=600"),
      },
    })
  })

  it("leaves the picture out when there is none", () => {
    const href = chartShowHref([], [], {
      feedUrl: "https://other.example/feed",
      imageUrl: null,
    })
    expect(href.params).not.toHaveProperty("image")
  })
})
