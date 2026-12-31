// LOFI-FORK: the podcasts section's library reads (see FORK.md).
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { StoredEpisode } from "./library"
import {
  LIBRARY_KEYS,
  afterFailedRead,
  afterRead,
  firstState,
  forgetReads,
  handOverEpisode,
  queryForKey,
  readAhead,
  rememberRead,
  smartCountsKey,
  takeAhead,
} from "./libraryQuery"
import { DEFAULT_RULES } from "./playlistRules"

beforeEach(() => forgetReads())

describe("queryForKey", () => {
  it("shows the read when it was made for this key", () => {
    const state = { key: "show:a", data: ["a"], loading: false, error: null }
    expect(queryForKey(state, "show:a")).toEqual({
      data: ["a"],
      loading: false,
      error: null,
    })
  })

  it("is loading, not the old key's answer, right after the key changes", () => {
    // Opening a smart playlist: the empty "smart:none" read must not show as "no episodes".
    const state = { key: "smart:none", data: [], loading: false, error: null }
    expect(queryForKey(state, "smart:p1")).toEqual({
      data: undefined,
      loading: true,
      error: null,
    })
  })

  it("does not carry the old key's error over either", () => {
    const state = {
      key: "show:a",
      data: undefined,
      loading: false,
      error: "No",
    }
    expect(queryForKey(state, "show:b").error).toBeNull()
  })
})

describe("the reads kept for the next screen", () => {
  it("shows a kept read at once while the screen reads again", () => {
    forgetReads()
    rememberRead("shows", ["a"])
    expect(firstState("shows")).toEqual({
      key: "shows",
      data: ["a"],
      loading: false,
      error: null,
    })
  })

  it("keeps only the first screen's reads, and nothing for other keys", () => {
    rememberRead("show:s1", ["a"])
    expect(firstState("show:s1").loading).toBe(true)
  })

  it("is loading for a key nothing was kept for", () => {
    forgetReads()
    expect(firstState("shows")).toEqual({
      key: "shows",
      data: undefined,
      loading: true,
      error: null,
    })
  })

  it("answers a changed key with its kept read rather than loading", () => {
    forgetReads()
    rememberRead("shows", ["b"])
    const state = { key: "latest", data: ["a"], loading: false, error: null }
    expect(queryForKey(state, "shows").data).toEqual(["b"])
  })
})

describe("the Library tab's lists", () => {
  it("keeps each list the Library tab and its pages only draw", () => {
    for (const key of [
      "playlists",
      "playlist-item-counts",
      "starred",
      "recent-shows",
      "history",
      "bookmarks",
    ]) {
      expect(Object.values(LIBRARY_KEYS)).toContain(key)
      rememberRead(key, [key])
      expect(firstState(key).data).toEqual([key])
    }
  })

  it("keeps the smart playlists' counts, so their rows have them on the first draw", () => {
    const playlist = { id: "p1", rules: DEFAULT_RULES }
    const key = smartCountsKey([playlist, { ...playlist, id: "p2" }])
    rememberRead(key, [2, 5])
    expect(firstState(key).data).toEqual([2, 5])
    // Another playlist, or another rule, is another key, which starts loading.
    const other = {
      ...playlist,
      rules: { ...DEFAULT_RULES, starredOnly: true },
    }
    for (const playlists of [[], [playlist], [other, playlist]])
      expect(firstState(smartCountsKey(playlists)).loading).toBe(true)
  })

  it("never keeps a playlist's own read, whose editor seeds its draft from it", () => {
    rememberRead("playlist:p1", { id: "p1" })
    expect(firstState("playlist:p1").loading).toBe(true)
  })
})

describe("the last shows' episode lists", () => {
  it("shows a kept list at once, for the shows read last", () => {
    rememberRead("episodes:s1", ["e1"])
    expect(firstState("episodes:s1")).toEqual({
      key: "episodes:s1",
      data: ["e1"],
      loading: false,
      error: null,
    })
  })

  it("keeps five and lets the one used longest ago go", () => {
    for (const id of ["a", "b", "c", "d", "e"])
      rememberRead(`episodes:${id}`, [id])
    // "a" is asked for again, so "b" is now the one used longest ago.
    rememberRead("episodes:a", ["a2"])
    rememberRead("episodes:f", ["f"])
    expect(firstState("episodes:b").loading).toBe(true)
    expect(firstState("episodes:a").data).toEqual(["a2"])
    for (const id of ["c", "d", "e", "f"]) {
      expect(firstState(`episodes:${id}`).loading).toBe(false)
    }
  })

  it("does not take a list of another kind for an episode list", () => {
    rememberRead("episodes:s1", ["e1"])
    for (const id of ["a", "b", "c", "d", "e", "f"]) {
      rememberRead(`episodes-by-ids:${id}`, [id])
    }
    // Six other lists were read since, and the show's own is still there.
    expect(firstState("episodes:s1").data).toEqual(["e1"])
    expect(firstState("episodes-by-ids:a").loading).toBe(true)
  })

  it("keeps the lists that stand again beside one of their episodes", () => {
    // Each has its rows in the first frame there, so the list does not blink and keeps its place.
    for (const key of [
      "smart:p1:{}:newest",
      "playlist-entries:p2",
      "episodes-by-ids:e1,e2",
    ]) {
      rememberRead(key, [key])
      expect(firstState(key).data).toEqual([key])
    }
  })
})

describe("the episode a row hands over", () => {
  const episode = { id: "e1", title: "One" } as StoredEpisode

  it("is the first state of that episode's page, once", () => {
    handOverEpisode(episode, 1000)
    expect(firstState("episode:e1", 1500)).toEqual({
      key: "episode:e1",
      data: episode,
      loading: false,
      error: null,
    })
    expect(firstState("episode:e1", 1500).loading).toBe(true)
  })

  it("is not given to another episode's page", () => {
    handOverEpisode(episode, 1000)
    expect(firstState("episode:e2", 1000).loading).toBe(true)
    expect(firstState("episode:e1", 1000).loading).toBe(false)
  })

  it("is dropped when the page did not open within a few seconds", () => {
    handOverEpisode(episode, 1000)
    expect(firstState("episode:e1", 1000 + 60_000).loading).toBe(true)
  })
})

describe("the read that begins under the finger", () => {
  const key = "episodes:s1"
  const rows = [{ id: "e1" }]

  it("is there when the page draws, and the page makes none of its own", async () => {
    const load = vi.fn(() => Promise.resolve(rows))
    readAhead(key, 7, load, 1000)
    await vi.waitFor(() => expect(firstState(key).loading).toBe(false))
    expect(firstState(key).data).toBe(rows)
    await expect(takeAhead(key, 7, 1100)).resolves.toBe(rows)
    expect(load).toHaveBeenCalledOnce()
  })

  it("is given once, so a later read of the page is a new one", () => {
    readAhead(key, 7, () => Promise.resolve(rows), 1000)
    expect(takeAhead(key, 7, 1100)).not.toBeNull()
    expect(takeAhead(key, 7, 1100)).toBeNull()
  })

  it("is not taken for another page, another library or a page that opens later", () => {
    const begin = () => readAhead(key, 7, () => Promise.resolve(rows), 1000)
    begin()
    expect(takeAhead("episodes:s2", 7, 1100)).toBeNull()
    expect(takeAhead(key, 8, 1100)).toBeNull()
    begin()
    expect(takeAhead(key, 7, 1000 + 60_000)).toBeNull()
  })

  it("leaves a read that fails to the page", async () => {
    readAhead(key, 7, () => Promise.reject(new Error("busy")), 1000)
    await vi.waitFor(() => expect(takeAhead(key, 7, 1100)).toBeNull())
    expect(firstState(key).loading).toBe(true)
  })
})

describe("a read that failed", () => {
  it("keeps the rows the screen already shows for the same key", () => {
    const shown = { key: "shows", data: ["a"], loading: false, error: null }
    expect(afterFailedRead(shown, "shows", "offline")).toEqual({
      key: "shows",
      data: ["a"],
      loading: false,
      error: null,
    })
  })

  it("shows the error when there was nothing, or the rows were another key's", () => {
    const empty = { key: "shows", data: undefined, loading: true, error: null }
    expect(afterFailedRead(empty, "shows", "offline").error).toBe("offline")
    const other = { key: "show:a", data: ["a"], loading: false, error: null }
    expect(afterFailedRead(other, "shows", "offline")).toEqual({
      key: "shows",
      data: undefined,
      loading: false,
      error: "offline",
    })
  })

  it("keeps the error when the kept row is only a list's partial one", () => {
    const row = { id: "e", notes: "Start", partial: true }
    const shown = { key: "episode:e", data: row, loading: false, error: null }
    expect(afterFailedRead(shown, "episode:e", "broken")).toEqual({
      key: "episode:e",
      data: row,
      loading: false,
      error: "broken",
    })
  })
})

describe("afterRead", () => {
  const state = {
    key: "latest",
    data: [{ id: "a", position: 1 }],
    loading: false,
    error: null,
  }

  it("keeps the same state when the read found the same rows", () => {
    expect(afterRead(state, "latest", [{ id: "a", position: 1 }])).toBe(state)
  })

  it("keeps the same state for equal maps", () => {
    const counts = {
      key: "plays",
      data: new Map([["s1", [1, 2]]]),
      loading: false,
      error: null,
    }
    expect(afterRead(counts, "plays", new Map([["s1", [1, 2]]]))).toBe(counts)
    expect(
      afterRead(counts, "plays", new Map([["s1", [1, 3]]])).data?.get("s1"),
    ).toEqual([1, 3])
    expect(afterRead(counts, "plays", new Map([["s2", [1, 2]]]))).not.toBe(
      counts,
    )
  })

  it("takes the new rows when something changed", () => {
    const data = [{ id: "a", position: 2 }]
    expect(afterRead(state, "latest", data).data).toBe(data)
  })

  it("takes a read for another key, or one that ends loading or an error", () => {
    expect(afterRead(state, "other", state.data).key).toBe("other")
    const failed = { ...state, error: "No" }
    expect(afterRead(failed, "latest", state.data).error).toBeNull()
    const loading = { ...state, data: undefined, loading: true }
    expect(afterRead(loading, "latest", undefined).loading).toBe(false)
  })
})
