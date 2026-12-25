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

  it("has every title before it begins with the notes", async () => {
    let go = () => {}
    const index = createSearchIndex(
      async () => [row, { ...row, id: "e2", title: "Lunar rover" }],
      () => 0,
      // Each episode is a stretch of its own, so the third rest comes after the first notes.
      {
        now: () => (clock += 100),
        rest: () =>
          ++rests === 3
            ? new Promise<void>((resolve) => (go = resolve))
            : Promise.resolve(),
      },
    )
    let clock = 0
    let rests = 0
    const titles = await index.titles()
    expect(rankEpisodes("moon", titles)).toEqual(["e1"])
    expect(rankEpisodes("lunar", titles)[0]).toBe("e2")
    expect(index.whole()).toBe(false)
    await vi.waitFor(() => expect(rests).toBe(3))
    go()
    expect(rankEpisodes("camp", await index.docs())).toEqual(["e1", "e2"])
    expect(index.whole()).toBe(true)
  })

  it("is not whole any more once the words changed", async () => {
    let version = 0
    const index = createSearchIndex(
      async () => [row],
      () => version,
    )
    expect(index.whole()).toBe(false)
    await index.docs()
    expect(index.whole()).toBe(true)
    version = 1
    expect(index.whole()).toBe(false)
  })

  it("tries again after a failed read", async () => {
    const load = vi
      .fn<() => Promise<(typeof row)[]>>()
      .mockRejectedValueOnce(new Error("nope"))
      .mockResolvedValue([row])
    const index = createSearchIndex(load, () => 0)
    await expect(index.docs()).rejects.toThrow("nope")
    expect(await index.docs()).toHaveLength(1)
    load.mockRejectedValueOnce(new Error("nope"))
    const other = createSearchIndex(load, () => 0)
    await expect(other.titles()).rejects.toThrow("nope")
    expect(await other.titles()).toHaveLength(1)
  })
})
