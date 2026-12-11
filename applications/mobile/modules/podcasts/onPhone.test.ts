import { describe, expect, it } from "vitest"

import { mapFromList } from "./downloads"
import type { DownloadInfo } from "./index"
import type { StoredEpisode } from "./library"
import { finishedDownloadsReader, onPhoneEntries } from "./onPhone"

const download = (
  episodeId: string,
  patch: Partial<DownloadInfo> = {},
): DownloadInfo => ({
  episodeId,
  state: "downloaded",
  date: 1000,
  updatedAt: 1000,
  ...patch,
})

const episode = (id: string, patch: Partial<StoredEpisode> = {}) =>
  ({
    id,
    showId: "s",
    positionSeconds: 0,
    played: false,
    durationSeconds: 600,
    ...patch,
  }) as StoredEpisode

describe("onPhoneEntries", () => {
  it("lists finished downloads, newest download first", () => {
    const list = [
      download("a", { date: 1 }),
      download("b", { date: 3 }),
      download("c", { date: 2 }),
    ]
    const episodes = ["a", "b", "c"].map((id) => episode(id))
    expect(
      onPhoneEntries(list, episodes, new Set()).map((e) => e.episode.id),
    ).toEqual(["b", "c", "a"])
  })

  it("leaves out downloads that are not finished", () => {
    const list = [
      download("a"),
      download("b", { state: "downloading" }),
      download("c", { state: "failed" }),
    ]
    const episodes = ["a", "b", "c"].map((id) => episode(id))
    expect(
      onPhoneEntries(list, episodes, new Set()).map((e) => e.episode.id),
    ).toEqual(["a"])
  })

  it("leaves out episodes already on the Up Next shelf and episodes not in the library", () => {
    const list = [download("a"), download("b"), download("gone")]
    const episodes = [episode("a"), episode("b")]
    expect(
      onPhoneEntries(list, episodes, new Set(["a"])).map((e) => e.episode.id),
    ).toEqual(["b"])
  })

  it("keeps at most 12", () => {
    const ids = Array.from({ length: 15 }, (_, i) => `e${i}`)
    const list = ids.map((id, i) => download(id, { date: i }))
    expect(
      onPhoneEntries(
        list,
        ids.map((id) => episode(id)),
        new Set(),
      ),
    ).toHaveLength(12)
  })

  it("calls an episode in progress a resume and any other new", () => {
    const list = [download("a"), download("b")]
    const episodes = [episode("a", { positionSeconds: 30 }), episode("b")]
    const kinds = onPhoneEntries(list, episodes, new Set()).map((e) => e.kind)
    expect(kinds.sort()).toEqual(["new", "resume"])
  })
})

describe("onPhoneEntries kinds", () => {
  it("calls a played but still downloaded episode played, not new", () => {
    const list = [download("a"), download("b"), download("c")]
    const episodes = [
      episode("a", { played: true, positionSeconds: 600 }),
      episode("b", { positionSeconds: 30 }),
      episode("c"),
    ]
    const kinds = Object.fromEntries(
      onPhoneEntries(list, episodes, new Set()).map((e) => [
        e.episode.id,
        e.kind,
      ]),
    )
    expect(kinds).toEqual({ a: "played", b: "resume", c: "new" })
  })
})

describe("finishedDownloadsReader", () => {
  const moving = (bytes: number) =>
    mapFromList([
      download("a", { state: "downloading", bytes, expected: 100 }),
      download("b"),
    ])

  it("gives the very same list while only progress changes", () => {
    const read = finishedDownloadsReader()
    const first = read(moving(10))
    expect(first.map((info) => info.episodeId)).toEqual(["b"])
    expect(read(moving(40))).toBe(first)
  })

  it("gives a new list when a download finishes", () => {
    const read = finishedDownloadsReader()
    const first = read(moving(10))
    const next = read(mapFromList([download("a"), download("b")]))
    expect(next).not.toBe(first)
    expect(next.map((info) => info.episodeId).sort()).toEqual(["a", "b"])
  })
})
