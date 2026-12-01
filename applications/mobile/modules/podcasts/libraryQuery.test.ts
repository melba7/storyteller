// LOFI-FORK: the podcasts section's library reads (see FORK.md).
import { describe, expect, it } from "vitest"

import { queryForKey } from "./libraryQuery"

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
