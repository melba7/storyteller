// LOFI-FORK: the podcasts section's charts, read ahead (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { NEW_CATEGORIES } from "./chartLists"
import { chartsToWarm, warmCharts } from "./chartWarm"
import { TOP_CHART, forgetCharts, keptNow } from "./charts"
import { forgetEpisodes, keptEpisodesNow } from "./topEpisodes"

beforeEach(() => {
  forgetCharts()
  forgetEpisodes()
})

const saved = JSON.stringify([
  {
    appleId: "1",
    title: "One",
    author: "A",
    feedUrl: "https://feeds.test/1",
    imageUrl: null,
  },
])

describe("chartsToWarm", () => {
  it("is the top chart and New's categories, and not the episode list", () => {
    const ids = chartsToWarm([])
    expect(ids).toContain(TOP_CHART)
    expect(ids).toHaveLength(NEW_CATEGORIES + 1)
    expect(ids).not.toContain("top-episodes")
  })
})

describe("warmCharts", () => {
  it("holds each saved chart for the first frame, without fetching", async () => {
    const cacheGet = vi.fn(async (key: string) =>
      key === "chart:top" || key === "chart:1303"
        ? { value: saved, savedAt: 0 }
        : null,
    )
    await warmCharts([], { cacheGet, cachePut: async () => {} })
    expect(keptNow(TOP_CHART)?.[0]?.title).toBe("One")
    expect(keptNow("1303")).not.toBeNull()
    expect(keptNow("1301")).toBeNull()
  })

  it("holds the saved episode chart too", async () => {
    const episodes = JSON.stringify([
      {
        episodeId: "e1",
        title: "One",
        showId: "1",
        showName: "S",
        imageUrl: null,
        feedUrl: "https://feeds.test/1",
      },
    ])
    const cacheGet = async (key: string) =>
      key === "chart:top-episodes-2" ? { value: episodes, savedAt: 0 } : null
    await warmCharts([], { cacheGet, cachePut: async () => {} })
    expect(keptEpisodesNow()?.[0]?.title).toBe("One")
  })

  it("leaves a chart whose cache can't be read to its page", async () => {
    const cacheGet = async () => {
      throw new Error("no db")
    }
    await expect(
      warmCharts([], { cacheGet, cachePut: async () => {} }),
    ).resolves.toBeUndefined()
  })
})
