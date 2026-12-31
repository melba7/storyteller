// LOFI-FORK: the podcasts section's forgiving episode search (see FORK.md).
import { describe, expect, it, vi } from "vitest"

import { notifyLibraryChanged, wordsVersion } from "./changes"
import { type SearchReads, createSearchIndex, showIndex } from "./searchIndex"
import { rankEpisodes } from "./wordIndex"

const row = {
  place: 1,
  id: "e1",
  title: "Moon base",
  notes: "<p>Lunar camp</p>",
  show_title: "Space Show",
}
const rover = { ...row, place: 2, id: "e2", title: "Lunar rover" }

/** The reads of a file with these rows, which gives so many notes at a time. */
function file(rows: readonly (typeof row)[], atATime = 500) {
  return {
    titles: vi.fn<SearchReads["titles"]>(async () =>
      rows.map(({ notes: _, ...title }) => title),
    ),
    notes: vi.fn<SearchReads["notes"]>(async (after) =>
      rows
        .filter(({ place }) => place > after)
        .sort((a, b) => a.place - b.place)
        .slice(0, atATime)
        .map(({ place, notes }) => ({ place, notes })),
    ),
  }
}

describe("showIndex", () => {
  it("has the titles and the notes of a show's episodes", async () => {
    const index = await showIndex([
      { id: "a", title: "Moon base", notes: null },
      { id: "b", title: "Rockets", notes: "<b>Lunar</b> camp" },
    ])
    expect(rankEpisodes("moon", index)).toEqual(["a"])
    expect(rankEpisodes("lunar", index)).toEqual(["b"])
  })
})

describe("createSearchIndex", () => {
  it("cuts up the title, the show and the notes", async () => {
    const index = await createSearchIndex(file([row, rover]), () => 0).all()
    expect(rankEpisodes("base", index)).toEqual(["e1"])
    expect(rankEpisodes("space", index)).toEqual(["e1", "e2"])
    expect(rankEpisodes("camp", index)).toEqual(["e1", "e2"])
    expect(rankEpisodes("p", index)).toEqual([])
  })

  it("takes a row without words as an episode that nothing finds", async () => {
    const read = {
      titles: async () => [{ place: 1, id: "x", title: null }],
      notes: async (after: number) =>
        after < 1 ? [{ place: 1, notes: null }] : [],
    }
    expect((await createSearchIndex(read, () => 0).all()).ids).toEqual(["x"])
  })

  it("reads once while the library stays the same, and again after it changed", async () => {
    const read = file([row])
    let version = 0
    const index = createSearchIndex(read, () => version)
    expect(rankEpisodes("lunar", await index.all())).toEqual(["e1"])
    await index.all()
    expect(read.titles).toHaveBeenCalledTimes(1)
    version = 1
    await index.all()
    expect(read.titles).toHaveBeenCalledTimes(2)
  })

  it("is not read again for a change that touches no search word", async () => {
    const read = file([row])
    const index = createSearchIndex(read, wordsVersion)
    await index.all()
    await index.all()
    expect(read.titles).toHaveBeenCalledTimes(1)
    notifyLibraryChanged(false)
    await index.all()
    expect(read.titles).toHaveBeenCalledTimes(1)
    notifyLibraryChanged()
    await index.all()
    expect(read.titles).toHaveBeenCalledTimes(2)
  })

  it("reads the notes a few at a time, each with the episode it belongs to", async () => {
    const rows = Array.from({ length: 7 }, (_, at) => ({
      ...row,
      // The titles come in another order than the places in the file.
      place: 70 - at * 10,
      id: `e${at}`,
      notes: `word${at}`,
    }))
    const read = file(rows, 3)
    const index = await createSearchIndex(read, () => 0).all()
    expect(read.notes.mock.calls.map(([after]) => after)).toEqual([
      0, 30, 60, 70,
    ])
    for (const { id, notes } of rows)
      expect(rankEpisodes(notes, index)[0]).toBe(id)
  })

  it("lets fingers and pictures have their turn while it cuts up many episodes", async () => {
    const many = Array.from({ length: 30 }, (_, at) => ({
      ...row,
      place: at + 1,
      id: `e${at}`,
    }))
    let clock = 0
    const rest = vi.fn(async () => {})
    const index = createSearchIndex(
      file(many),
      () => 0,
      // Every look at the clock is a millisecond later, so an episode takes one.
      { now: () => clock++, rest },
    )
    const { ids } = await index.all()
    expect(ids).toEqual(many.map(({ id }) => id))
    expect(rest.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(rest.mock.calls.length).toBeLessThan(10)
  })

  it("has every title before it begins with the notes", async () => {
    let go = () => {}
    const read = file([row, rover], 1)
    const { notes } = read
    const waiting = vi.fn<SearchReads["notes"]>(async (after) => {
      if (after === 1) await new Promise<void>((resolve) => (go = resolve))
      return notes(after)
    })
    const index = createSearchIndex({ ...read, notes: waiting }, () => 0)
    const titles = await index.titles()
    expect(rankEpisodes("moon", titles)).toEqual(["e1"])
    expect(rankEpisodes("lunar", titles)[0]).toBe("e2")
    expect(index.whole()).toBe(false)
    await vi.waitFor(() => expect(waiting).toHaveBeenCalledTimes(2))
    expect(rankEpisodes("camp", titles)).toEqual(["e1"])
    go()
    expect(rankEpisodes("camp", await index.all())).toEqual(["e1", "e2"])
    expect(index.whole()).toBe(true)
  })

  it("stops with old notes, and gives who waits for them the new ones", async () => {
    let rows = [row, rover]
    let version = 0
    const read = {
      titles: vi.fn<SearchReads["titles"]>(() => file(rows).titles()),
      notes: vi.fn<SearchReads["notes"]>((after) => file(rows, 1).notes(after)),
    }
    const index = createSearchIndex(read, () => version)
    const waiting = index.all()
    await index.titles()
    rows = [{ ...row, id: "e3", notes: "Martian dust" }]
    version = 1
    expect(rankEpisodes("martian", await waiting)).toEqual(["e3"])
    expect(await index.all()).toBe(await waiting)
    expect(index.whole()).toBe(true)
    expect(read.titles).toHaveBeenCalledTimes(2)
    // One look of the old build, then the new one's note and its end.
    expect(read.notes).toHaveBeenCalledTimes(3)
  })

  it("is not whole any more once the words changed", async () => {
    let version = 0
    const index = createSearchIndex(file([row]), () => version)
    expect(index.whole()).toBe(false)
    await index.all()
    expect(index.whole()).toBe(true)
    version = 1
    expect(index.whole()).toBe(false)
  })

  it("tries again after a failed read", async () => {
    const read = file([row])
    read.titles.mockRejectedValueOnce(new Error("nope"))
    const index = createSearchIndex(read, () => 0)
    await expect(index.all()).rejects.toThrow("nope")
    expect((await index.all()).ids).toHaveLength(1)
    read.titles.mockRejectedValueOnce(new Error("nope"))
    const other = createSearchIndex(read, () => 0)
    await expect(other.titles()).rejects.toThrow("nope")
    expect((await other.titles()).ids).toHaveLength(1)
  })

  it("tries again after the notes could not be read", async () => {
    const read = file([row])
    read.notes.mockRejectedValueOnce(new Error("nope"))
    const index = createSearchIndex(read, () => 0)
    await expect(index.all()).rejects.toThrow("nope")
    expect(rankEpisodes("camp", await index.all())).toEqual(["e1"])
  })
})
