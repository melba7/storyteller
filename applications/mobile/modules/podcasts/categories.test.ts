// LOFI-FORK: the podcasts section's "For you" rules (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type FollowedShow,
  buildForYou,
  chartCategoryFor,
  forYouKey,
  forYouOmit,
  isFollowed,
  pickForYou,
  topLevelNames,
} from "./categories"
import { type ChartShow } from "./charts"
import {
  buildFromHeld,
  forgetForYou,
  lastForYou,
  rememberForYou,
  sameSuggestions,
} from "./forYouKept"

function followed(
  title: string,
  categories: string[],
  feedUrl = `https://feeds.test/${title}`,
): FollowedShow {
  return { title, feedUrl, categories }
}

function chartShow(
  title: string,
  feedUrl = `https://charts.test/${title}`,
): ChartShow {
  return { appleId: title, title, author: "", feedUrl, imageUrl: null }
}

describe("topLevelNames", () => {
  it("keeps each top-level name once and reads subcategories as their top", () => {
    expect(
      topLevelNames([
        "Business",
        "Business › Investing",
        "Comedy",
        "Tech › AI",
      ]),
    ).toEqual(["Business", "Comedy", "Tech"])
    expect(topLevelNames([])).toEqual([])
  })
})

describe("chartCategoryFor", () => {
  it("finds Apple's category by name, ignoring case", () => {
    expect(chartCategoryFor("health & fitness")?.id).toBe("1512")
    expect(chartCategoryFor("Government")?.id).toBe("1511")
    expect(chartCategoryFor("Gardening")).toBeNull()
  })
})

describe("pickForYou", () => {
  it("puts the most common categories first and stops at three", () => {
    const picks = pickForYou([
      followed("A", ["Comedy", "News"]),
      followed("B", ["News", "Comedy", "Sports"]),
      followed("C", ["News", "Technology"]),
      followed("D", ["History"]),
    ])
    expect(picks.map((p) => p.category.name)).toEqual([
      "News",
      "Comedy",
      "History",
    ])
  })

  it("breaks ties by name, and names the first followed show in the category", () => {
    const picks = pickForYou([
      followed("Zed", ["Science", "Arts"]),
      followed("Amy", ["Arts"]),
      followed("Bo", ["Science"]),
    ])
    expect(picks.map((p) => [p.category.name, p.because])).toEqual([
      ["Arts", "Zed"],
      ["Science", "Zed"],
    ])
  })

  it("counts a show once for a category even with subcategories", () => {
    const picks = pickForYou([
      followed("A", ["Business", "Business › Investing", "Business › Careers"]),
      followed("B", ["Comedy"]),
      followed("C", ["Comedy"]),
    ])
    expect(picks.map((p) => p.category.name)).toEqual(["Comedy", "Business"])
  })

  it("merges names that are the same chart category", () => {
    const picks = pickForYou([
      followed("A", ["comedy"]),
      followed("B", ["Comedy"]),
      followed("C", ["News"]),
    ])
    expect(picks.map((p) => [p.category.name, p.because])).toEqual([
      ["Comedy", "A"],
      ["News", "C"],
    ])
  })

  it("skips categories Apple has no chart for, and gives nothing without categories", () => {
    const picks = pickForYou([
      followed("A", ["Gardening"]),
      followed("B", ["Gardening", "Music"]),
    ])
    expect(picks.map((p) => p.category.name)).toEqual(["Music"])
    expect(pickForYou([followed("A", [])])).toEqual([])
    expect(pickForYou([])).toEqual([])
  })
})

describe("isFollowed", () => {
  const mine = [followed("The Daily", [], "https://Feeds.example.com/daily/")]

  it("matches by feed link, ignoring scheme, case and a trailing slash", () => {
    expect(
      isFollowed(chartShow("Other", "http://feeds.example.com/daily"), mine),
    ).toBe(true)
  })

  it("matches by title, ignoring case", () => {
    expect(isFollowed(chartShow("the daily "), mine)).toBe(true)
  })

  it("does not match a different show", () => {
    expect(isFollowed(chartShow("Planet Money"), mine)).toBe(false)
  })
})

describe("buildForYou", () => {
  const mine = [
    followed("My Money Show", ["Business"], "https://feeds.test/money"),
    followed("My Jokes", ["Comedy"]),
  ]
  const picks = pickForYou(mine)
  const charts = new Map([
    [
      "1321",
      [
        chartShow("Planet Money"),
        chartShow("Same Feed", "https://feeds.test/money"),
        chartShow("Acquired"),
      ],
    ],
    ["1303", [chartShow("my jokes")]],
  ])

  it("leaves out followed shows and says which show each comes from", () => {
    const result = buildForYou(picks, charts, mine)
    expect(result).toHaveLength(1)
    expect(result[0]?.category.name).toBe("Business")
    expect(result[0]?.because).toBe("My Money Show")
    expect(result[0]?.shows.map((s) => s.title)).toEqual([
      "Planet Money",
      "Acquired",
    ])
  })

  it("leaves out a category whose chart is missing or all followed", () => {
    expect(buildForYou(picks, new Map(), mine)).toEqual([])
  })

  it("keeps at most the number asked for", () => {
    const result = buildForYou(picks, charts, mine, 1)
    expect(result[0]?.shows).toHaveLength(1)
  })
})

describe("forYouOmit", () => {
  const mine = [
    followed("My Money Show", ["Business"]),
    followed("My Jokes", ["Comedy"]),
  ]
  const picks = pickForYou(mine)
  const drawn = buildForYou(picks, new Map([["1321", [chartShow("A")]]]), mine)

  it("gives every pick while For You is loading, so the planned lists hold still", () => {
    expect(forYouOmit(picks, [], false)).toEqual(["1321", "1303"])
  })

  it("gives only the categories For You drew once it has loaded", () => {
    expect(forYouOmit(picks, drawn, true)).toEqual(["1321"])
    expect(forYouOmit(picks, [], true)).toEqual([])
  })
})

describe("forYouKey", () => {
  const a = followed("A", ["Comedy"])
  const b = followed("B", ["Comedy"])

  it("stays the same for a new array of the same shows, whatever the order", () => {
    const one = forYouKey(pickForYou([a, b]), [a, b])
    const two = forYouKey(pickForYou([{ ...b }, { ...a }]), [
      { ...b },
      { ...a },
    ])
    expect(two).toBe(one)
  })

  it("changes when a show is followed or a pick changes", () => {
    const c = followed("C", ["News"])
    expect(forYouKey(pickForYou([a, b, c]), [a, b, c])).not.toBe(
      forYouKey(pickForYou([a, b]), [a, b]),
    )
  })
})

describe("suggestions built from held charts", () => {
  const mine = [
    followed("My Money Show", ["Business"], "https://feeds.test/money"),
    followed("My Jokes", ["Comedy"]),
  ]
  const picks = pickForYou(mine)
  const held = (chart: string) =>
    chart === "1321"
      ? [
          chartShow("Planet Money"),
          chartShow("Same Feed", "https://feeds.test/money"),
        ]
      : null

  it("builds from the held chart of each pick, whatever its age", () => {
    const result = buildFromHeld(picks, mine, held)
    expect(result?.map((s) => s.category.id)).toEqual(["1321"])
    expect(result?.[0]?.shows.map((s) => s.title)).toEqual(["Planet Money"])
  })

  it("is null when no pick has a held chart, so the page waits for the network", () => {
    expect(buildFromHeld(picks, mine, () => null)).toBeNull()
  })

  it("is empty, not null, when the held charts hold only followed shows", () => {
    const only = (chart: string) =>
      chart === "1321"
        ? [chartShow("Same Feed", "https://feeds.test/money")]
        : null
    expect(buildFromHeld(picks, mine, only)).toEqual([])
  })

  it("knows when a newer answer draws the same shelves", () => {
    const a = buildForYou(picks, new Map([["1321", [chartShow("A")]]]), mine)
    const same = buildForYou(picks, new Map([["1321", [chartShow("A")]]]), mine)
    const other = buildForYou(
      picks,
      new Map([["1321", [chartShow("B")]]]),
      mine,
    )
    expect(sameSuggestions(a, same)).toBe(true)
    expect(sameSuggestions(a, other)).toBe(false)
    expect(sameSuggestions(a, [])).toBe(false)
  })

  it("keeps the last built suggestions only for the key they were built for", () => {
    forgetForYou()
    const built = buildForYou(
      picks,
      new Map([["1321", [chartShow("A")]]]),
      mine,
    )
    rememberForYou(forYouKey(picks, mine), built)
    expect(lastForYou(forYouKey(picks, mine))).toBe(built)
    expect(lastForYou("another")).toBeNull()
  })
})
