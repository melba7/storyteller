// LOFI-FORK: the podcasts section's rules (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import { type DirectoryShow } from "./directory"
import {
  channelLine,
  foldName,
  forgetPublishers,
  heldPublisher,
  loadPublisher,
  publisherUrl,
  showsOf,
  sortPublisher,
} from "./publisher"

const DAY = 24 * 60 * 60 * 1000

const show = (title: string, author: string): DirectoryShow => ({
  id: title,
  title,
  author,
  feedUrl: `https://feeds.example.com/${encodeURIComponent(title)}`,
  imageUrl: null,
})

/** One result as Apple's directory writes it. */
const result = (title: string, artistName: string) => ({
  collectionId: title.length,
  collectionName: title,
  artistName,
  feedUrl: `https://feeds.example.com/${encodeURIComponent(title)}`,
  artworkUrl600: `https://pictures.example.com/${encodeURIComponent(title)}.jpg`,
})

/** The cache of the library, in memory. */
function cache(now = 0) {
  const rows = new Map<string, { value: string; savedAt: number }>()
  const deps = {
    now: () => now,
    cacheGet: (key: string) => Promise.resolve(rows.get(key) ?? null),
    cachePut: (key: string, value: string) => {
      rows.set(key, { value, savedAt: now })
      return Promise.resolve()
    },
  }
  return { rows, deps }
}

const answers = (...results: object[]) =>
  vi.fn(() => Promise.resolve(Response.json({ results })))

beforeEach(forgetPublishers)

describe("foldName", () => {
  it("does not mind capitals, accents, dots, spaces and 'The'", () => {
    expect(foldName("The  Gull Point Radio, Inc.")).toBe("gullpointradioinc")
    expect(foldName("Café & Co")).toBe(foldName("CAFE and Co"))
    expect(foldName("Theater of the Mind")).toBe("theaterofthemind")
  })
})

describe("showsOf", () => {
  const found = [
    show("The Harbour Log", "Gull Point Radio"),
    show("Night Ferry", "gull point radio"),
    show("Fan Talk", "Gull Point Radio Fans"),
    show("Elsewhere", "Someone Else"),
  ]

  it("keeps the shows of just this maker", () => {
    expect(
      showsOf("Gull Point Radio", found).map(({ title }) => title),
    ).toEqual(["The Harbour Log", "Night Ferry"])
  })

  it("takes the makers whose name holds it when there is no such one", () => {
    expect(showsOf("Gull Point", found).map(({ title }) => title)).toEqual([
      "The Harbour Log",
      "Night Ferry",
      "Fan Talk",
    ])
    expect(showsOf("Nobody", found)).toEqual([])
    expect(showsOf("  ", found)).toEqual([])
  })
})

describe("loadPublisher", () => {
  it("asks Apple's directory for the maker and keeps the answer for a day", async () => {
    const { rows, deps } = cache(1000)
    const fetchFn = answers(
      result("The Harbour Log", "Gull Point Radio"),
      result("Fan Talk", "Gull Point Radio Fans"),
    )
    const first = await loadPublisher("Gull Point Radio", { ...deps, fetchFn })
    expect(fetchFn).toHaveBeenCalledWith(
      publisherUrl("Gull Point Radio"),
      expect.anything(),
    )
    expect(first.shows.map(({ title }) => title)).toEqual(["The Harbour Log"])
    expect(first.more).toBe(false)
    expect([...rows.keys()]).toEqual(["publisher:gullpointradio"])

    const again = await loadPublisher("Gull Point Radio", {
      ...deps,
      now: () => 1000 + DAY - 1,
      fetchFn,
    })
    expect(again).toEqual(first)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(heldPublisher("gull point radio")).toEqual(first)
  })

  it("shows the old answer while a new one comes, and keeps it when none does", async () => {
    const { deps } = cache(0)
    await loadPublisher("Gull Point Radio", {
      ...deps,
      fetchFn: answers(result("The Harbour Log", "Gull Point Radio")),
    })
    const early = vi.fn()
    const later = await loadPublisher(
      "Gull Point Radio",
      {
        ...deps,
        now: () => DAY + 1,
        fetchFn: () => Promise.reject(new Error("offline")),
      },
      early,
    )
    expect(early).toHaveBeenCalledTimes(1)
    expect(later.shows).toHaveLength(1)
  })

  it("says why it has nothing without a network, and keeps no empty answer", async () => {
    const { rows, deps } = cache()
    await expect(
      loadPublisher("Gull Point Radio", {
        ...deps,
        fetchFn: () => Promise.reject(new Error("offline")),
      }),
    ).rejects.toThrow("Check your connection")
    const nothing = await loadPublisher("Gull Point Radio", {
      ...deps,
      fetchFn: answers(),
    })
    expect(nothing).toEqual({ shows: [], more: false })
    expect(rows.size).toBe(0)
    expect(heldPublisher("Gull Point Radio")).toBeNull()
  })

  it("knows that Apple tells only 200 of a large maker's shows", async () => {
    const { deps } = cache()
    const many = Array.from({ length: 200 }, (_, index) =>
      result(`Show ${index}`, "Gull Point Radio"),
    )
    const { more } = await loadPublisher("Gull Point Radio", {
      ...deps,
      fetchFn: answers(...many),
    })
    expect(more).toBe(true)
  })

  it("reads a broken kept answer as none", async () => {
    const { rows, deps } = cache()
    rows.set("publisher:gullpointradio", { value: "{", savedAt: 0 })
    const fetchFn = answers(result("The Harbour Log", "Gull Point Radio"))
    const { shows } = await loadPublisher("Gull Point Radio", {
      ...deps,
      fetchFn,
    })
    expect(shows).toHaveLength(1)
  })
})

describe("sortPublisher", () => {
  it("has the followed shows first, also one that Apple does not list", () => {
    const listed = show("The Harbour Log", "Gull Point Radio")
    const other = show("Night Ferry", "Gull Point Radio")
    const followed = [
      { id: "1", feedUrl: listed.feedUrl, author: "Gull Point" },
      {
        id: "2",
        feedUrl: "https://own.example.com/feed",
        author: "gull point radio",
      },
      { id: "3", feedUrl: "https://else.example.com/feed", author: null },
    ]
    const { mine, others } = sortPublisher("Gull Point Radio", followed, [
      listed,
      other,
    ])
    expect(mine.map(({ id }) => id)).toEqual(["1", "2"])
    expect(others).toEqual([other])
  })
})

describe("channelLine", () => {
  it("counts the shows", () => {
    expect(channelLine(0, false)).toBe("Channel")
    expect(channelLine(1, false)).toBe("Channel · 1 Show")
    expect(channelLine(12, false)).toBe("Channel · 12 Shows")
    expect(channelLine(200, true)).toBe("Channel · 200+ Shows")
  })
})
