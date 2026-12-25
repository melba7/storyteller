// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { notifyLibraryChanged, wordsVersion } from "./changes"
import { rankEpisodes } from "./fuzzySearch"
import { createSearchIndex, docFromRow } from "./searchIndex"

const row = {
  id: "e1",
  title: "Moon base",
  notes: "<p>Lunar camp</p>",
  published_at: 5,
  show_title: "Space Show",
}

describe("docFromRow", () => {
  it("cuts up the title, the show and the notes", () => {
    const doc = docFromRow(row)
    expect(doc).toMatchObject({
      id: "e1",
      title: ["moon", "base"],
      show: ["space", "show"],
      notes: ["lunar", "camp"],
      publishedAt: 5,
    })
    expect(
      docFromRow({ id: "x", title: null, published_at: null }).title,
    ).toEqual([])
  })
})

describe("createSearchIndex", () => {
  it("reads once while the library stays the same, and again after it changed", async () => {
    const load = vi.fn(async () => [row])
    let version = 0
    const index = createSearchIndex(load, () => version)
    expect(rankEpisodes("lunar", await index.docs())).toEqual(["e1"])
    await index.docs()
    expect(load).toHaveBeenCalledTimes(1)
    version = 1
    await index.docs()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it("is not read again for a change that touches no search word", async () => {
    const load = vi.fn(async () => [row])
    const index = createSearchIndex(load, wordsVersion)
    await index.docs()
    await index.docs()
    expect(load).toHaveBeenCalledTimes(1)
    notifyLibraryChanged(false)
    await index.docs()
    expect(load).toHaveBeenCalledTimes(1)
    notifyLibraryChanged()
    await index.docs()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it("lets fingers and pictures have their turn while it cuts up many episodes", async () => {
    const many = Array.from({ length: 30 }, (_, at) => ({
      ...row,
      id: `e${at}`,
    }))
    let clock = 0
    const rest = vi.fn(async () => {})
    const index = createSearchIndex(
      async () => many,
      () => 0,
      // Every look at the clock is a millisecond later, so an episode takes one.
      { now: () => clock++, rest },
    )
    const docs = await index.docs()
    expect(docs.map(({ id }) => id)).toEqual(many.map(({ id }) => id))
    expect(rest.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(rest.mock.calls.length).toBeLessThan(10)
  })

  it("tries again after a failed read", async () => {
    const load = vi
      .fn<() => Promise<(typeof row)[]>>()
      .mockRejectedValueOnce(new Error("nope"))
      .mockResolvedValue([row])
    const index = createSearchIndex(load, () => 0)
    await expect(index.docs()).rejects.toThrow("nope")
    expect(await index.docs()).toHaveLength(1)
  })
})
