// LOFI-FORK: the podcasts section's library reads (see FORK.md).
import { beforeEach, describe, expect, it } from "vitest"

import {
  firstState,
  forgetReads,
  queryForKey,
  rememberRead,
} from "./libraryQuery"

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
    rememberRead("episodes:s1", ["a"])
    expect(firstState("episodes:s1").loading).toBe(true)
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
