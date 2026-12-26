// LOFI-FORK: the podcasts section's multi-select (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  type BulkAction,
  bulkDone,
  bulkTargets,
  pickedEpisodes,
  selectAll,
  selectionLabel,
  toggleSelected,
  upNextOrder,
} from "./selection"

const episode = (
  id: string,
  extra: Partial<{ played: boolean; archived: boolean; starred: boolean }> = {},
) => ({
  id,
  played: false,
  archived: false,
  starred: false,
  ...extra,
})

describe("toggleSelected", () => {
  it("adds an id that is not selected and removes one that is", () => {
    expect(toggleSelected(["a"], "b")).toEqual(["a", "b"])
    expect(toggleSelected(["a", "b"], "a")).toEqual(["b"])
  })
})

describe("selectAll", () => {
  it("selects every id, or none when all are already selected", () => {
    expect(selectAll([], ["a", "b"])).toEqual(["a", "b"])
    expect(selectAll(["a"], ["a", "b"])).toEqual(["a", "b"])
    expect(selectAll(["a", "b"], ["a", "b"])).toEqual([])
  })
})

describe("selectionLabel", () => {
  it("says how many are selected", () => {
    expect(selectionLabel(0)).toBe("Select episodes")
    expect(selectionLabel(1)).toBe("1 selected")
    expect(selectionLabel(4)).toBe("4 selected")
  })
})

describe("bulkTargets", () => {
  const list = [
    episode("a"),
    episode("b", { played: true }),
    episode("c", { archived: true }),
    episode("d", { starred: true }),
  ]

  it("marks played only the episodes that are not played", () => {
    expect(bulkTargets("played", list, new Set())).toEqual(["a", "c", "d"])
  })

  it("marks unplayed only the played ones", () => {
    expect(bulkTargets("unplayed", list, new Set())).toEqual(["b"])
  })

  it("archives the ones that are not archived, and unarchive does the reverse", () => {
    expect(bulkTargets("archive", list, new Set())).toEqual(["a", "b", "d"])
    expect(bulkTargets("unarchive", list, new Set())).toEqual(["c"])
  })

  it("stars the ones not starred, and unstars the starred", () => {
    expect(bulkTargets("star", list, new Set())).toEqual(["a", "b", "c"])
    expect(bulkTargets("unstar", list, new Set())).toEqual(["d"])
  })

  it("downloads the ones that are not archived, played or already on the phone", () => {
    expect(bulkTargets("download", list, new Set(["a"]))).toEqual(["d"])
  })

  it("queues every selected episode", () => {
    expect(bulkTargets("queueNext", list, new Set())).toEqual([
      "a",
      "b",
      "c",
      "d",
    ])
    expect(bulkTargets("queueLast", list, new Set())).toEqual([
      "a",
      "b",
      "c",
      "d",
    ])
  })
})

describe("upNextOrder", () => {
  it("adds to the bottom in the order shown", () => {
    expect(upNextOrder(["a", "b", "c"], "last")).toEqual([
      { id: "a", place: "last" },
      { id: "b", place: "last" },
      { id: "c", place: "last" },
    ])
  })

  it("adds to the top from the last one up, so they end up in the order shown", () => {
    expect(upNextOrder(["a", "b", "c"], "next")).toEqual([
      { id: "c", place: "next" },
      { id: "b", place: "next" },
      { id: "a", place: "next" },
    ])
  })
})

describe("pickedEpisodes", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }]

  it("keeps the picked episodes in the order of the list, not the order they were picked", () => {
    expect(pickedEpisodes(list, ["d", "b"])).toEqual([{ id: "b" }, { id: "d" }])
  })

  it("leaves out picked ids the list no longer shows", () => {
    expect(pickedEpisodes(list, ["c", "gone"])).toEqual([{ id: "c" }])
    expect(pickedEpisodes(list, [])).toEqual([])
    expect(pickedEpisodes([], ["a"])).toEqual([])
  })

  it("gives the very same episodes, not copies", () => {
    expect(pickedEpisodes(list, ["a"])[0]).toBe(list[0])
  })
})

describe("bulkDone", () => {
  it("says what was done and with how many", () => {
    expect(bulkDone("played", 1)).toBe("1 episode marked as played")
    expect(bulkDone("star", 3)).toBe("3 episodes saved")
    expect(bulkDone("download", 2)).toBe("Downloading 2 episodes")
    expect(bulkDone("queueLast", 2)).toBe("Added 2 episodes to Up Next")
  })

  it("says so when the action fits none of the picked episodes", () => {
    const actions: BulkAction[] = ["played", "archive", "unstar"]
    for (const action of actions)
      expect(bulkDone(action, 0)).toBe("Nothing to change")
    expect(bulkDone("download", 0)).toBe("Nothing to download")
  })
})
