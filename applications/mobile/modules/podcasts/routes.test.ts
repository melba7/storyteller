// LOFI-FORK: the podcasts section's routes (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  ACCOUNT_AD_RESULTS_HREF,
  ACCOUNT_HREF,
  arrangeHref,
  bookmarksHref,
  categoryHref,
  downloadsHref,
  episodeHref,
  historyHref,
  latestHref,
  oneParam,
  playlistEditHref,
  playlistHref,
  previewHref,
  pushOnce,
  TRANSCRIPT_HREF,
  savedHref,
  settingsHref,
  showHref,
  showsHref,
  tabBase,
  timedPress,
  isUpNext,
  upNextHref,
} from "./routes"

describe("tabBase", () => {
  it.each(["(home)", "(new)", "(library)", "(search)"])(
    "stays in the %s tab",
    (tab) => {
      expect(tabBase(["(root)", "podcasts", "(tabs)", tab, "show"])).toBe(
        `/podcasts/(tabs)/${tab}`,
      )
    },
  )

  it("uses the Home tab otherwise", () => {
    expect(tabBase(["(root)", "podcasts", "(tabs)"])).toBe(
      "/podcasts/(tabs)/(home)",
    )
    expect(tabBase([])).toBe("/podcasts/(tabs)/(home)")
  })
})

describe("show and episode links", () => {
  it("keep the tab and carry the id as a parameter", () => {
    const segments = ["(tabs)", "(new)", "show", "[id]"]
    expect(showHref(segments, "s1")).toEqual({
      pathname: "/podcasts/(tabs)/(new)/show/[id]",
      params: { id: "s1" },
    })
    expect(episodeHref(segments, "e1")).toEqual({
      pathname: "/podcasts/(tabs)/(new)/episode/[id]",
      params: { id: "e1" },
    })
    expect(settingsHref(["(tabs)", "(library)"], "s1")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/show-settings/[id]",
      params: { id: "s1" },
    })
  })
})

describe("playlist links", () => {
  it("open a playlist and its editor in the tab you are in", () => {
    expect(playlistHref(["(tabs)", "(library)"], "p1")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/playlist/[id]",
      params: { id: "p1" },
    })
    expect(playlistEditHref(["(tabs)", "(library)"], "new")).toEqual({
      pathname: "/podcasts/(tabs)/(library)/playlist-edit/[id]",
      params: { id: "new" },
    })
  })
})

describe("pages without a parameter", () => {
  it("open in the tab you are in", () => {
    const library = ["(tabs)", "(library)"]
    const home = ["(tabs)", "(home)"]
    expect(downloadsHref(library)).toBe("/podcasts/(tabs)/(library)/downloads")
    expect(historyHref(library)).toBe("/podcasts/(tabs)/(library)/history")
    expect(bookmarksHref(library)).toBe("/podcasts/(tabs)/(library)/bookmarks")
    expect(savedHref(library)).toBe("/podcasts/(tabs)/(library)/saved")
    expect(latestHref(library)).toBe("/podcasts/(tabs)/(library)/latest")
    expect(showsHref(home)).toBe("/podcasts/(tabs)/(home)/shows")
    expect(arrangeHref(home)).toBe("/podcasts/(tabs)/(home)/arrange")
    expect(upNextHref(home)).toBe("/podcasts/(tabs)/(home)/up-next")
    expect(upNextHref(library)).toBe("/podcasts/(tabs)/(library)/up-next")
  })

  it("know the queue page, which a line about Up Next does not open once more", () => {
    const tab = ["(root)", "podcasts", "(tabs)", "(library)"]
    expect(isUpNext([...tab, "up-next"])).toBe(true)
    expect(isUpNext(tab)).toBe(false)
    expect(isUpNext([...tab, "episode", "[id]"])).toBe(false)
  })
})

describe("preview and category links", () => {
  it("open a preview in the tab you are in, with the feed as a parameter", () => {
    expect(previewHref(["(tabs)", "(search)"], "https://f.test/rss")).toEqual({
      pathname: "/podcasts/(tabs)/(search)/preview",
      params: { feed: encodeURIComponent("https://f.test/rss") },
    })
    expect(previewHref(["(tabs)", "(library)"], "u").pathname).toBe(
      "/podcasts/(tabs)/(library)/preview",
    )
  })

  it("name the episode a search result meant, when it is known", () => {
    expect(
      previewHref(["(tabs)", "(search)"], "u", { guid: "g", audioUrl: "a" })
        .params,
    ).toEqual({ feed: "u", guid: "g", audio: "a" })
    expect(
      previewHref(["(tabs)", "(search)"], "u", { guid: null, audioUrl: "" })
        .params,
    ).toEqual({ feed: "u" })
  })

  it("passes the episode title for a chart that has no guid or audio", () => {
    expect(
      previewHref(["(tabs)", "(home)"], "u", { title: "Episode One" }).params,
    ).toEqual({ feed: "u", title: "Episode%20One" })
  })

  it("round-trips feed, guid, audio and title through the router's two decodes", () => {
    const feed = "https://f.test/a%20b%2Fc%26d%25?x=1&y=a+b#frag é"
    const episode = {
      guid: "tag:x,2020:100%/a b&c",
      audioUrl: "https://cdn.test/a%2Fb.mp3?t=%41&u=1+2",
      title: "50% off & more + 100%25",
    }
    const { params } = previewHref(["(tabs)", "(home)"], feed, episode)
    // The link puts each value in the query once (href.js), the router parses the query once
    // (URLSearchParams), and useLocalSearchParams decodes it once more.
    const seen = Object.fromEntries(
      new URLSearchParams(
        Object.entries(params)
          .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
          .join("&"),
      ).entries(),
    )
    const hook = Object.fromEntries(
      Object.entries(seen).map(([k, v]) => [k, decodeURIComponent(v)]),
    )
    expect(hook).toEqual({
      feed,
      guid: episode.guid,
      audio: episode.audioUrl,
      title: episode.title,
    })
  })

  it("open a category's chart in New, or in Search when you are there", () => {
    expect(categoryHref("1321")).toEqual({
      pathname: "/podcasts/(tabs)/(new)/category/[id]",
      params: { id: "1321" },
    })
    expect(categoryHref("1321", ["(tabs)", "(search)"]).pathname).toBe(
      "/podcasts/(tabs)/(search)/category/[id]",
    )
  })
})

describe("the account sheet", () => {
  it("is its own stack over the tabs", () => {
    expect(ACCOUNT_HREF).toBe("/podcasts/account")
  })

  it("has the Ad skipping results page inside it", () => {
    expect(ACCOUNT_AD_RESULTS_HREF).toBe("/podcasts/account/ad-results")
  })
})

describe("the transcript page", () => {
  it("is a page of the podcasts section with no tab, like the player", () => {
    expect(TRANSCRIPT_HREF).toBe("/podcasts/transcript")
  })
})

describe("pushOnce", () => {
  const router = () => ({ push: vi.fn() })
  /** A press by a finger at this time, or by VoiceOver. */
  const press = (timestamp?: number) => ({
    nativeEvent: timestamp === undefined ? {} : { timestamp },
  })

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
  })

  it("drops the same page pushed again within 600 ms", () => {
    const r = router()
    const href = showHref([], "once-a")
    pushOnce(r, href)
    vi.advanceTimersByTime(300)
    pushOnce(r, showHref([], "once-a"))
    vi.advanceTimersByTime(299)
    pushOnce(r, href)
    expect(r.push).toHaveBeenCalledTimes(1)
  })

  it("drops the second tap also when a slow page kept it waiting for longer", () => {
    const r = router()
    pushOnce(r, showHref([], "once-slow"))
    // The clock goes on while the page is drawn, but no timer rings.
    vi.setSystemTime(Date.now() + 900)
    pushOnce(r, showHref([], "once-slow"))
    expect(r.push).toHaveBeenCalledTimes(1)
  })

  it("drops the second tap also when iOS passed it on late", () => {
    const r = router()
    const open = timedPress(() => pushOnce(r, showHref([], "once-late")))
    open(press(10_000))
    // iOS puts the page on the screen and passes no touch on meanwhile, but the timer rings.
    vi.advanceTimersByTime(1500)
    open(press(10_370))
    expect(r.push).toHaveBeenCalledTimes(1)
  })

  it("opens it again for a finger that took its time", () => {
    const r = router()
    const open = timedPress(() => pushOnce(r, showHref([], "once-again")))
    open(press(10_000))
    vi.advanceTimersByTime(1500)
    open(press(11_500))
    expect(r.push).toHaveBeenCalledTimes(2)
  })

  it("opens it again when the press before was timed by another clock", () => {
    const r = router()
    const open = timedPress(() => pushOnce(r, showHref([], "once-clocks")))
    // A book on its shelf tells the time of day, and its card how long the phone has been on.
    open(press(Date.now()))
    vi.advanceTimersByTime(60_000)
    open(press(10_000))
    vi.advanceTimersByTime(60_000)
    open(press(Date.now()))
    expect(r.push).toHaveBeenCalledTimes(3)
  })

  it("goes by the timer alone for a press without a finger, as VoiceOver's", () => {
    const r = router()
    const open = timedPress(() => pushOnce(r, showHref([], "once-spoken")))
    open(press())
    vi.advanceTimersByTime(600)
    open(press())
    vi.advanceTimersByTime(600)
    open(press(10_000))
    expect(r.push).toHaveBeenCalledTimes(3)
  })

  it("forgets the finger once its press is answered", () => {
    const r = router()
    const open = () => pushOnce(r, showHref([], "once-over"))
    const fails = timedPress(() => {
      open()
      throw new Error("the press failed")
    })
    expect(() => {
      fails(press(10_000))
    }).toThrow("the press failed")
    vi.advanceTimersByTime(600)
    // The entry of a menu, say.
    open()
    expect(r.push).toHaveBeenCalledTimes(2)
  })

  it("opens it again after 600 ms", () => {
    const r = router()
    pushOnce(r, showHref([], "once-b"))
    vi.advanceTimersByTime(600)
    pushOnce(r, showHref([], "once-b"))
    expect(r.push).toHaveBeenCalledTimes(2)
  })

  it("opens a different page at once", () => {
    const r = router()
    pushOnce(r, showHref([], "once-c"))
    pushOnce(r, showHref([], "once-d"))
    pushOnce(r, "/podcasts/account")
    expect(r.push).toHaveBeenCalledTimes(3)
  })

  it("counts from the last push when pages follow each other", () => {
    const r = router()
    pushOnce(r, showHref([], "once-e"))
    vi.advanceTimersByTime(500)
    pushOnce(r, showHref([], "once-f"))
    // The first page's 600 ms are over, the second page's are not.
    vi.advanceTimersByTime(200)
    pushOnce(r, showHref([], "once-f"))
    expect(r.push).toHaveBeenCalledTimes(2)
  })

  it("takes the same parameters in another order for the same page", () => {
    const r = router()
    const one = { pathname: "/p", params: { a: "1", b: "2" } }
    const two = { pathname: "/p", params: { b: "2", a: "1" } }
    pushOnce(r, one)
    vi.advanceTimersByTime(100)
    pushOnce(r, two)
    expect(r.push).toHaveBeenCalledTimes(1)
  })

  it("compares a page by its parameters, not only its path", () => {
    const r = router()
    pushOnce(r, previewHref([], "https://a.example/rss"))
    vi.advanceTimersByTime(100)
    pushOnce(r, previewHref([], "https://b.example/rss"))
    expect(r.push).toHaveBeenCalledTimes(2)
  })
})

describe("oneParam", () => {
  it("takes a string as it is", () => {
    expect(oneParam("https://a.example/rss")).toBe("https://a.example/rss")
    expect(oneParam("")).toBe("")
  })

  it("takes the first item when the parameter was repeated", () => {
    expect(oneParam(["first", "second"])).toBe("first")
  })

  it("gives undefined for anything else", () => {
    expect(oneParam(undefined)).toBeUndefined()
    expect(oneParam([])).toBeUndefined()
    expect(oneParam([1, "x"])).toBeUndefined()
    expect(oneParam(5)).toBeUndefined()
    expect(oneParam(null)).toBeUndefined()
  })
})
