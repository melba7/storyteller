// LOFI-FORK: the podcasts section's grouped chart loading (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  applyListEvent,
  startChartLoad,
  initialListStates,
  startListStates,
  loadChartGroups,
  listsToRead,
  noteSaves,
  withList,
  keptChart,
  type ChartListUpdate,
  type ListState,
} from "./chartBatch"
import {
  CACHE_MS,
  type ChartDeps,
  type ChartShow,
  forgetCharts,
  loadChart,
  rememberChart,
} from "./charts"
import { EPISODES_CHART, forgetEpisodes, rememberEpisodes } from "./topEpisodes"

beforeEach(() => {
  forgetCharts()
  forgetEpisodes()
})

const NOW = 10_000_000_000

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

/** A category chart of 50 shows whose ids are unique to the genre. */
function chartFor(genre: string): unknown {
  return {
    feed: {
      entry: Array.from({ length: 50 }, (_, i) => ({
        id: { attributes: { "im:id": `${genre}-${i}` } },
        "im:name": { label: `Show ${genre}-${i}` },
        "im:artist": { label: "A" },
        "im:image": [
          { label: "https://x.test/i.png", attributes: { height: "170" } },
        ],
      })),
    },
  }
}

function lookupFor(url: string): unknown {
  const ids = decodeURIComponent(url.split("id=")[1] ?? "").split(",")
  return {
    results: ids.map((id) => ({
      collectionId: id,
      feedUrl: `https://feeds.test/${id}`,
    })),
  }
}

function setup(
  store = new Map<string, { value: string; savedAt: number }>(),
  failing: (url: string) => boolean = () => false,
) {
  const calls: string[] = []
  const fetchFn = vi.fn(async (url: string) => {
    calls.push(url)
    if (failing(url)) return json({}, 500)
    if (url.includes("/lookup")) return json(lookupFor(url))
    const genre = /genre=(\d+)/.exec(url)?.[1] ?? "x"
    return json(chartFor(genre))
  })
  const deps: ChartDeps = {
    fetchFn,
    cacheGet: async (key) => store.get(key) ?? null,
    cachePut: async (key, value) => {
      store.set(key, { value, savedAt: NOW })
    },
    now: () => NOW,
  }
  return { deps, calls, store }
}

function keep(
  store: Map<string, { value: string; savedAt: number }>,
  id: string,
  age: number,
) {
  const shows: ChartShow[] = [
    {
      appleId: `${id}-0`,
      title: "Old",
      author: "A",
      feedUrl: `https://feeds.test/${id}-0`,
      imageUrl: null,
    },
  ]
  store.set(`chart:${id}`, { value: JSON.stringify(shows), savedAt: NOW - age })
  return shows
}

function collect() {
  const events: [string, ChartListUpdate][] = []
  return {
    events,
    onList: (id: string, u: ChartListUpdate) => events.push([id, u]),
  }
}

const lookups = (calls: string[]) => calls.filter((c) => c.includes("/lookup"))

describe("loadChartGroups", () => {
  it("fetches seven lists with seven feed requests and three lookups of at most 150 ids", async () => {
    const { deps, calls } = setup()
    const { events, onList } = collect()
    const ids = ["1", "2", "3", "4", "5", "6", "7"]
    await loadChartGroups(ids, deps, onList)
    expect(calls).toHaveLength(7 + 3)
    const looked = lookups(calls)
    expect(looked).toHaveLength(3)
    for (const url of looked) {
      expect(url.split("id=")[1]!.split(",").length).toBeLessThanOrEqual(150)
    }
    expect(events.filter(([, u]) => u.status === "loaded")).toHaveLength(7)
  })

  it("makes no request for a fresh kept list", async () => {
    const store = new Map()
    const shows = keep(store, "1", 1000)
    const { deps, calls } = setup(store)
    const { events, onList } = collect()
    await loadChartGroups(["1"], deps, onList)
    expect(calls).toEqual([])
    expect(events).toEqual([["1", { status: "kept", shows, fresh: true }]])
  })

  it("reports an old kept list first, then replaces it", async () => {
    const store = new Map()
    keep(store, "1", CACHE_MS + 1)
    const { deps } = setup(store)
    const { events, onList } = collect()
    await loadChartGroups(["1"], deps, onList)
    expect(events.map(([, u]) => u.status)).toEqual(["kept", "loaded"])
    expect(events[0]![1]).toMatchObject({ fresh: false })
    expect(JSON.parse(store.get("chart:1")!.value)).toHaveLength(50)
  })

  it("reports every kept list before any fetch starts", async () => {
    const store = new Map()
    keep(store, "1", CACHE_MS + 1)
    keep(store, "2", CACHE_MS + 1)
    const { deps } = setup(store)
    const { events, onList } = collect()
    await loadChartGroups(["1", "2"], deps, onList)
    expect(events.map(([, u]) => u.status)).toEqual([
      "kept",
      "kept",
      "loaded",
      "loaded",
    ])
  })

  it("lets the other lists of a group arrive when one feed answers 500", async () => {
    const store = new Map()
    const old = keep(store, "2", CACHE_MS + 1)
    const { deps } = setup(store, (url) => url.includes("genre=2/"))
    const { events, onList } = collect()
    await loadChartGroups(["1", "2", "3"], deps, onList)
    const last = (id: string) => events.filter(([i]) => i === id).at(-1)![1]
    expect(last("1").status).toBe("loaded")
    expect(last("3").status).toBe("loaded")
    expect(last("2")).toEqual({ status: "failed", shows: old })
  })

  it("fails only its own group when the lookup fails", async () => {
    const { deps, store } = setup(
      undefined,
      (url) => url.includes("/lookup") && url.includes("id=1-"),
    )
    const { events, onList } = collect()
    await loadChartGroups(["1", "2", "3", "4"], deps, onList)
    const status = (id: string) => events.find(([i]) => i === id)![1].status
    expect(["1", "2", "3"].map(status)).toEqual(["failed", "failed", "failed"])
    expect(events.find(([i]) => i === "1")![1]).toEqual({
      status: "failed",
      shows: null,
    })
    expect(status("4")).toBe("loaded")
    expect(store.has("chart:4")).toBe(true)
    expect(store.has("chart:1")).toBe(false)
  })

  it("asks no lookup for links already known from the kept copy", async () => {
    const store = new Map()
    // The kept copy knows show 1-0, which is the only entry we make the chart hold.
    keep(store, "1", CACHE_MS + 1)
    const { deps, calls } = setup(store)
    await loadChartGroups(["1"], deps, () => {})
    const ids = lookups(calls)[0]!.split("id=")[1]!.split(",")
    expect(ids).not.toContain("1-0")
    expect(ids).toHaveLength(49)
  })

  it("fetches once when two calls overlap", async () => {
    const { deps, calls } = setup()
    const a = collect()
    const b = collect()
    await Promise.all([
      loadChartGroups(["1", "2"], deps, a.onList),
      loadChartGroups(["1", "2"], deps, b.onList),
    ])
    expect(calls).toHaveLength(2 + 1)
    expect(a.events.filter(([, u]) => u.status === "loaded")).toHaveLength(2)
    expect(b.events.filter(([, u]) => u.status === "loaded")).toHaveLength(2)
  })
})

describe("loadChart and loadChartGroups together", () => {
  it("fetch a list once whichever starts first, and give the same shows", async () => {
    for (const chartFirst of [true, false]) {
      const { deps, calls } = setup()
      const { events, onList } = collect()
      const ids = ["91", "92"]
      const chart = () => loadChart("91", deps)
      const groups = () => loadChartGroups(ids, deps, onList)
      const [a, b] = chartFirst ? [chart(), groups()] : [groups(), chart()]
      await Promise.all([a, b])
      const shows = await chart()
      expect(calls.filter((c) => c.includes("genre=91"))).toHaveLength(1)
      expect(lookups(calls).filter((c) => c.includes("91-0"))).toHaveLength(1)
      const loaded = events.find(
        ([id, u]) => id === "91" && u.status === "loaded",
      )
      expect(loaded?.[1].shows).toEqual(shows)
      expect(shows).toHaveLength(50)
    }
  })
})

describe("an empty answer while an old copy is kept", () => {
  it("gives a waiting loadChart the old list", async () => {
    const store = new Map()
    const old = keep(store, "1", 10 * 24 * 3600 * 1000)
    const { deps } = setup(store)
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    deps.fetchFn = vi.fn(async () => {
      await gate
      return json({ feed: { entry: [] } })
    })
    const groups = loadChartGroups(["1"], deps, () => {})
    await vi.waitFor(() => expect(deps.fetchFn).toHaveBeenCalled())
    const waiting = loadChart("1", deps)
    await new Promise((resolve) => setTimeout(resolve, 0))
    release()
    await groups
    expect(await waiting).toEqual(old)
  })
})

describe("keptChart", () => {
  it("gives null for nothing kept, damage or a failing cache", async () => {
    const { deps } = setup(
      new Map([["chart:1", { value: "{x", savedAt: NOW }]]),
    )
    expect(await keptChart("1", deps)).toBeNull()
    expect(await keptChart("2", deps)).toBeNull()
    expect(
      await keptChart("2", {
        ...deps,
        cacheGet: async () => {
          throw new Error("no db")
        },
      }),
    ).toBeNull()
  })
})

describe("keptChart for an old copy", () => {
  it("gives a copy over a day old as not fresh, so a page can draw it at once", async () => {
    const { deps, store } = setup()
    const shows = keep(store, "1301", CACHE_MS + 1000)
    expect(await keptChart("1301", deps)).toEqual({ shows, fresh: false })
  })
})

describe("initialListStates", () => {
  it("starts each list that is kept ready to draw, the others not in the map", async () => {
    const { deps, store } = setup()
    const shows = keep(store, "1301", 1000)
    keep(store, "1303", CACHE_MS * 3)
    await keptChart("1301", deps)
    await keptChart("1303", deps)
    const states = initialListStates(["1301", "1303", "1304"])
    expect(states["1301"]).toEqual({ status: "ready", shows })
    expect(states["1303"]?.status).toBe("ready")
    expect(states["1304"]).toBeUndefined()
  })

  it("starts the episode list ready too when the warm-up held it", () => {
    const episode = {
      episodeId: "e1",
      title: "One",
      showId: "1",
      showName: "S",
      imageUrl: null,
      feedUrl: "https://feeds.test/1",
    }
    expect(initialListStates([EPISODES_CHART])).toEqual({})
    rememberEpisodes([episode])
    expect(initialListStates([EPISODES_CHART, "1301"])).toEqual({
      [EPISODES_CHART]: { status: "ready", episodes: [episode] },
    })
  })

  it("gives every list that is not kept no state, so nothing is made up", () => {
    expect(initialListStates(["1301"])).toEqual({})
  })

  it("lets a round of loading start a kept list ready instead of as a skeleton", async () => {
    const { deps, store } = setup()
    const shows = keep(store, "1301", 1000)
    await keptChart("1301", deps)
    expect(startListStates({}, ["1301", "1304"], true)).toEqual({
      "1301": { status: "ready", shows },
      "1304": { status: "loading" },
    })
  })

  it("holds what a round of loading reports, for the next page", async () => {
    const { deps } = setup()
    await loadChartGroups(["1301"], deps, () => {})
    expect(initialListStates(["1301"])["1301"]?.status).toBe("ready")
  })
})

describe("applyListEvent", () => {
  const shows = [{ appleId: "1" }] as ChartShow[]
  const loading: ListState = { status: "loading" }
  const ready: ListState = { status: "ready", shows }

  it("makes a kept or loaded list ready with its shows", () => {
    expect(
      applyListEvent(loading, { status: "kept", shows, fresh: false }),
    ).toEqual(ready)
    expect(applyListEvent(loading, { status: "loaded", shows })).toEqual(ready)
  })

  it("replaces the shows of a ready list when new ones load", () => {
    const fresh = [{ appleId: "2" }] as ChartShow[]
    expect(applyListEvent(ready, { status: "loaded", shows: fresh })).toEqual({
      status: "ready",
      shows: fresh,
    })
  })

  it("keeps the shows when a fetch fails after the list was ready", () => {
    expect(applyListEvent(ready, { status: "failed", shows: null })).toBe(ready)
    expect(applyListEvent(ready, { status: "failed", shows })).toEqual(ready)
  })

  it("gives missing when a fetch fails with nothing kept", () => {
    expect(applyListEvent(loading, { status: "failed", shows: null })).toEqual({
      status: "missing",
    })
  })

  it("draws the old copy when the fetch fails but one is kept", () => {
    expect(applyListEvent(loading, { status: "failed", shows })).toEqual(ready)
  })

  it("does not turn a ready list into missing when a load comes back empty", () => {
    expect(applyListEvent(ready, { status: "loaded", shows: [] })).toBe(ready)
    expect(applyListEvent(loading, { status: "loaded", shows: [] })).toEqual({
      status: "missing",
    })
  })
})

describe("startListStates", () => {
  const ready: ListState = { status: "ready", shows: [] }
  const missing: ListState = { status: "missing" }
  const loading: ListState = { status: "loading" }

  it("turns a missing list back into a skeleton on pull to refresh and the first load", () => {
    const next = startListStates(
      { a: missing, b: ready },
      ["a", "b", "c"],
      true,
    )
    expect(next).toEqual({ a: loading, b: ready, c: loading })
  })

  it("keeps a missing list missing on a focus retry, so the page does not flicker", () => {
    const next = startListStates(
      { a: missing, b: ready },
      ["a", "b", "c"],
      false,
    )
    expect(next).toEqual({ a: missing, b: ready, c: loading })
  })
})

describe("startChartLoad", () => {
  const failed = {
    chart: "top",
    data: undefined,
    loading: false,
    error: "Couldn't reach Apple's charts.",
  }

  it("keeps the error on screen when a quiet round starts", () => {
    expect(startChartLoad(failed, "top", true)).toEqual(failed)
  })

  it("shows the spinner again when the person asked", () => {
    expect(startChartLoad(failed, "top", false)).toEqual({
      chart: "top",
      data: undefined,
      loading: true,
      error: null,
    })
  })

  it("keeps a copy on screen either way", () => {
    const shown = { chart: "top", data: [1], loading: false, error: null }
    expect(startChartLoad(shown, "top", true)).toEqual(shown)
    expect(startChartLoad(shown, "top", false)).toEqual(shown)
  })

  it("starts another chart empty", () => {
    expect(startChartLoad(failed, "1301", true)).toEqual({
      chart: "1301",
      data: undefined,
      loading: true,
      error: null,
    })
  })
})

describe("a quiet retry", () => {
  const read = async (deps: ChartDeps, ids: string[]) => {
    let states: Record<string, ListState> = {}
    await loadChartGroups(ids, noteSaves(deps), (id, update) => {
      states = withList(states, id, (old) => applyListEvent(old, update))
    })
    return states
  }

  it("gives the same state object for the same shows", async () => {
    const store = new Map()
    keep(store, "1", 1000)
    const { deps } = setup(store)
    const states = await read(deps, ["1"])
    const again = structuredClone(states["1"] as { shows: ChartShow[] }).shows
    const event = { status: "kept", shows: again, fresh: true } as const
    expect(withList(states, "1", (old) => applyListEvent(old, event))).toBe(
      states,
    )
    expect(startListStates(states, ["1"], false)).toBe(states)
  })

  it("leaves a missing list's state alone when it fails again", () => {
    const states: Record<string, ListState> = { "1": { status: "missing" } }
    const event = { status: "failed", shows: null } as const
    expect(withList(states, "1", (old) => applyListEvent(old, event))).toBe(
      states,
    )
  })

  it("does not read a ready, fresh list again", async () => {
    const { deps } = setup()
    const states = await read(deps, ["1", "2"])
    expect(listsToRead(states, ["1", "2"], NOW)).toEqual([])
    expect(listsToRead(states, ["1", "2"], NOW + CACHE_MS)).toEqual(["1", "2"])
  })

  it("still reads a failed, a stale and a new list", async () => {
    const store = new Map()
    keep(store, "2", CACHE_MS + 1)
    const { deps } = setup(store, (url) => !url.includes("/lookup"))
    const states = await read(deps, ["1", "2"])
    expect(listsToRead(states, ["1", "2", "3"], NOW)).toEqual(["1", "2", "3"])
  })

  it("reads a list again when another page got newer shows for it", async () => {
    const store = new Map()
    keep(store, "1", 1000)
    const { deps } = setup(store)
    const states = await read(deps, ["1"])
    rememberChart("1", [{ appleId: "new" } as ChartShow])
    expect(listsToRead(states, ["1"], NOW)).toEqual(["1"])
  })
})
