// LOFI-FORK: the podcasts section's chart list plan (see FORK.md).
import { describe, expect, it } from "vitest"

import type { FollowedShow } from "./categories"
import { NEW_CATEGORIES, POPULAR_ORDER, planChartLists } from "./chartLists"
import { CHART_CATEGORIES, TOP_CHART } from "./charts"
import { LOCAL_FEED_URL } from "./localFiles"
import { EPISODES_CHART } from "./topEpisodes"

function show(title: string, categories: string[]): FollowedShow {
  return { title, feedUrl: `https://feeds.test/${title}`, categories }
}

const titles = (lists: { title: string }[]) => lists.map((l) => l.title)

describe("planChartLists", () => {
  it("with nothing followed gives Top Shows, Trending Episodes and four popular categories", () => {
    expect(titles(planChartLists([]))).toEqual([
      "Top Shows",
      "Trending Episodes",
      "Top in News",
      "Top in Comedy",
      "Top in True Crime",
      "Top in Society & Culture",
    ])
  })

  it("puts followed categories first, most common first, with no repeats", () => {
    const followed = [
      show("A", ["Science"]),
      show("B", ["Science", "News"]),
      show("C", ["History"]),
    ]
    expect(titles(planChartLists(followed))).toEqual([
      "Top Shows",
      "Trending Episodes",
      "Top in Science",
      "Top in History",
      "Top in News",
      "Top in Comedy",
    ])
  })

  it("has a shelf for no more than four categories, however many are followed", () => {
    const many = CHART_CATEGORIES.map(({ name }) => show(name, [name]))
    expect(planChartLists(many)).toHaveLength(2 + NEW_CATEGORIES)
  })

  it("ignores Your files", () => {
    const files = [
      { title: "Local", feedUrl: LOCAL_FEED_URL, categories: ["Science"] },
    ]
    expect(planChartLists(files)).toEqual(planChartLists([]))
  })

  it("uses only known category ids and a shelf of 20 (30 for episodes)", () => {
    const known = new Set(CHART_CATEGORIES.map((c) => c.id))
    expect([...POPULAR_ORDER].sort()).toEqual([...known].sort())
    for (const list of planChartLists([])) {
      if (list.kind === "episodes") {
        expect(list.shelf).toBe(30)
        continue
      }
      expect(list.shelf).toBe(20)
      if (list.id !== TOP_CHART) expect(known.has(list.id)).toBe(true)
    }
  })

  it("marks only Trending Episodes as the episodes kind", () => {
    const lists = planChartLists([])
    expect(lists.filter((l) => l.kind === "episodes").map((l) => l.id)).toEqual(
      [EPISODES_CHART],
    )
  })

  it("leaves out the ids in omit and keeps the order", () => {
    // New draws "Top Shows" itself, and "For You" has the first category.
    expect(titles(planChartLists([], [TOP_CHART, "1303"]))).toEqual([
      "Trending Episodes",
      "Top in News",
      "Top in True Crime",
      "Top in Society & Culture",
    ])
  })
})
