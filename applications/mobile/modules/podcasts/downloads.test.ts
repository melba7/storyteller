// LOFI-FORK: the podcasts section's downloads (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it } from "vitest"

import {
  applyChange,
  downloadFraction,
  downloadedIds,
  downloadedIdsKey,
  downloadLook,
  downloadedCount,
  finishedIdsReader,
  notFailedIdsReader,
  downloadsSummary,
  downloadMenuTitle,
  downloadPressWords,
  formatStorage,
  mapFromList,
  shouldDownloadOnPlay,
  skipAdsFor,
  skippingAnyFor,
  sortDownloads,
  storageOf,
} from "./downloads"
import type { DownloadInfo } from "./index"

const info = (patch: Partial<DownloadInfo> & { episodeId: string }) =>
  ({ state: "queued", updatedAt: 1000, ...patch }) as DownloadInfo

describe("applyChange", () => {
  it("adds and replaces a download by episode", () => {
    const first = applyChange({}, info({ episodeId: "a" }))
    const second = applyChange(
      first,
      info({ episodeId: "a", state: "downloading", bytes: 5, expected: 10 }),
    )
    expect(Object.keys(second)).toEqual(["a"])
    expect(second["a"]?.state).toBe("downloading")
    expect(first["a"]?.state).toBe("queued")
  })

  it("drops a removed download and keeps the same map when there was none", () => {
    const map = mapFromList([
      info({ episodeId: "a" }),
      info({ episodeId: "b" }),
    ])
    expect(
      Object.keys(applyChange(map, { episodeId: "a", state: "none" })),
    ).toEqual(["b"])
    expect(applyChange(map, { episodeId: "zzz", state: "none" })).toBe(map)
  })
})

describe("downloadFraction", () => {
  it("is the share received while downloading", () => {
    expect(
      downloadFraction(
        info({
          episodeId: "a",
          state: "downloading",
          bytes: 25,
          expected: 100,
        }),
      ),
    ).toBe(0.25)
  })
  it("is null when the size is unknown, and 1 once downloaded", () => {
    expect(
      downloadFraction(
        info({ episodeId: "a", state: "downloading", bytes: 25 }),
      ),
    ).toBeNull()
    expect(
      downloadFraction(
        info({ episodeId: "a", state: "downloaded", bytes: 25 }),
      ),
    ).toBe(1)
    expect(downloadFraction(info({ episodeId: "a" }))).toBeNull()
  })
  it("stays between 0 and 1", () => {
    expect(
      downloadFraction(
        info({
          episodeId: "a",
          state: "downloading",
          bytes: 300,
          expected: 100,
        }),
      ),
    ).toBe(1)
  })
})

describe("downloadPressWords", () => {
  it("says only what a tap does: the row's words say how the download stands", () => {
    expect(downloadPressWords("download", "Ep 1")).toBe("Download Ep 1")
    expect(downloadPressWords("cancel", "Ep 1")).toBe(
      "Cancel the download of Ep 1",
    )
    expect(downloadPressWords("retry", "Ep 1")).toBe("Download Ep 1 again")
    expect(downloadPressWords("delete", "Ep 1")).toBe(
      "Remove the download of Ep 1",
    )
  })
})

describe("downloadLook", () => {
  it("offers a download for an episode with none", () => {
    expect(downloadLook(undefined, "Ep 1")).toMatchObject({
      icon: "download",
      action: "download",
      status: "",
      label: "Download Ep 1",
    })
  })
  it("says waiting for a queued download and lets it be cancelled", () => {
    expect(downloadLook(info({ episodeId: "a" }), "Ep 1")).toMatchObject({
      icon: "waiting",
      action: "cancel",
      status: "Waiting to download",
    })
  })
  it("shows the percent while downloading", () => {
    const look = downloadLook(
      info({
        episodeId: "a",
        state: "downloading",
        bytes: 421,
        expected: 1000,
      }),
      "Ep 1",
    )
    expect(look).toMatchObject({
      icon: "progress",
      fraction: 0.421,
      action: "cancel",
      status: "Downloading 42%",
    })
    expect(look.label).toBe("Downloading Ep 1, 42 percent. Cancel the download")
  })
  it("still says downloading when the size is not known", () => {
    const look = downloadLook(
      info({ episodeId: "a", state: "downloading", bytes: 5 }),
      "Ep 1",
    )
    expect(look).toMatchObject({ fraction: null, status: "Downloading" })
  })
  it("shows a check mark and the size once downloaded, with a delete action", () => {
    expect(
      downloadLook(
        info({ episodeId: "a", state: "downloaded", bytes: 52_400_000 }),
        "Ep 1",
      ),
    ).toMatchObject({
      icon: "done",
      action: "delete",
      status: "52.4 MB",
      label: "Downloaded Ep 1. Delete the download",
    })
  })
  it("shows the reason for a failed download and lets it try again", () => {
    expect(
      downloadLook(
        info({
          episodeId: "a",
          state: "failed",
          reason: "Stopped, tap to try again",
        }),
        "Ep 1",
      ),
    ).toMatchObject({
      icon: "failed",
      action: "retry",
      status: "Stopped, tap to try again",
    })
  })
})

describe("formatStorage", () => {
  it("writes sizes the way the phone's settings do", () => {
    expect(formatStorage(0)).toBe("0 MB")
    expect(formatStorage(512)).toBe("512 bytes")
    expect(formatStorage(12_000)).toBe("12 KB")
    expect(formatStorage(340_000_000)).toBe("340 MB")
    expect(formatStorage(52_400_000)).toBe("52.4 MB")
    expect(formatStorage(1_200_000_000)).toBe("1.2 GB")
    expect(formatStorage(2_000_000_000)).toBe("2 GB")
  })
  it("copes with numbers that are not sizes", () => {
    expect(formatStorage(Number.NaN)).toBe("0 MB")
    expect(formatStorage(-5)).toBe("0 MB")
  })
  it("moves up a unit when rounding reaches 1000", () => {
    expect(formatStorage(999_950)).toBe("1 MB")
    expect(formatStorage(999_700_000)).toBe("1 GB")
    expect(formatStorage(999_400_000)).toBe("999 MB")
  })
})

describe("storage and the summary", () => {
  const map = mapFromList([
    info({ episodeId: "a", state: "downloaded", bytes: 600_000_000 }),
    info({ episodeId: "b", state: "downloaded", bytes: 600_000_000 }),
    info({ episodeId: "c", state: "downloading", bytes: 999, expected: 2000 }),
  ])
  it("counts only finished downloads' bytes", () => {
    expect(storageOf(map)).toBe(1_200_000_000)
  })
  it("reads as a count and a size", () => {
    expect(downloadsSummary(map)).toBe("3 episodes, 1.2 GB")
    expect(downloadsSummary(mapFromList([info({ episodeId: "a" })]))).toBe(
      "1 episode, 0 MB",
    )
    expect(downloadsSummary({})).toBe("No downloads")
  })
})

describe("sortDownloads", () => {
  it("puts the newest first, using the finish time for finished ones", () => {
    const sorted = sortDownloads([
      info({
        episodeId: "old",
        state: "downloaded",
        date: 1000,
        updatedAt: 9000,
      }),
      info({ episodeId: "moving", updatedAt: 5000 }),
      info({
        episodeId: "new",
        state: "downloaded",
        date: 7000,
        updatedAt: 7000,
      }),
    ])
    expect(sorted.map((d) => d.episodeId)).toEqual(["new", "moving", "old"])
  })
  it("keeps equal times in a steady order and leaves the input alone", () => {
    const input = [info({ episodeId: "b" }), info({ episodeId: "a" })]
    expect(sortDownloads(input).map((d) => d.episodeId)).toEqual(["a", "b"])
    expect(input.map((d) => d.episodeId)).toEqual(["b", "a"])
  })
})

describe("downloadMenuTitle", () => {
  it("names each action the way the episode menu says it", () => {
    expect(downloadMenuTitle("download")).toBe("Download")
    expect(downloadMenuTitle("retry")).toBe("Download again")
    expect(downloadMenuTitle("cancel")).toBe("Cancel download")
    expect(downloadMenuTitle("delete")).toBe("Remove download")
  })
})

describe("shouldDownloadOnPlay", () => {
  const stream = { id: "e1" }

  it("downloads a streamed episode when nothing is downloaded, whatever the ad settings", () => {
    expect(shouldDownloadOnPlay(stream, undefined)).toBe(true)
  })
  it("downloads again one whose download failed", () => {
    expect(
      shouldDownloadOnPlay(stream, info({ episodeId: "e1", state: "failed" })),
    ).toBe(true)
  })
  it("leaves one that is queued, downloading or downloaded alone", () => {
    for (const state of ["queued", "downloading", "downloaded"] as const) {
      expect(
        shouldDownloadOnPlay(stream, info({ episodeId: "e1", state })),
      ).toBe(false)
    }
  })
  it("plays through its own download when the automatic one is queued or moving, whatever its bytes", () => {
    const waiting = { episodeId: "e1", automatic: true }
    expect(
      shouldDownloadOnPlay(stream, info({ ...waiting, state: "queued" })),
    ).toBe(true)
    expect(
      shouldDownloadOnPlay(
        stream,
        info({ ...waiting, state: "downloading", bytes: 0 }),
      ),
    ).toBe(true)
    // Bytes that have arrived do not change it: that download waits for Wi-Fi, so off Wi-Fi the
    // episode would never be saved, and a plain stream finds no ads. The player cancels it.
    expect(
      shouldDownloadOnPlay(
        stream,
        info({ ...waiting, state: "downloading", bytes: 5 }),
      ),
    ).toBe(true)
    expect(
      shouldDownloadOnPlay(
        stream,
        info({ ...waiting, state: "downloading", bytes: 5, expected: 10 }),
      ),
    ).toBe(true)
    // One the listener asked for is left alone, started or not.
    expect(
      shouldDownloadOnPlay(
        stream,
        info({ episodeId: "e1", automatic: false, state: "queued" }),
      ),
    ).toBe(false)
    expect(
      shouldDownloadOnPlay(
        stream,
        info({
          episodeId: "e1",
          automatic: false,
          state: "downloading",
          bytes: 5,
        }),
      ),
    ).toBe(false)
  })
  it("leaves a finished automatic download alone", () => {
    expect(
      shouldDownloadOnPlay(
        stream,
        info({ episodeId: "e1", automatic: true, state: "downloaded" }),
      ),
    ).toBe(false)
  })
  it("plays through its own download when a stopped run left an unfinished play-through one", () => {
    // Its row says it is the listener's own (automatic false), but nobody feeds it any more.
    for (const state of ["queued", "downloading"] as const) {
      expect(
        shouldDownloadOnPlay(
          stream,
          info({ episodeId: "e1", automatic: false, playThrough: true, state }),
        ),
      ).toBe(true)
    }
    expect(
      shouldDownloadOnPlay(
        stream,
        info({
          episodeId: "e1",
          automatic: false,
          playThrough: true,
          state: "downloaded",
        }),
      ),
    ).toBe(false)
  })
  it("does nothing for an added file or a preview", () => {
    expect(shouldDownloadOnPlay({ id: "file-1" }, undefined)).toBe(false)
    expect(shouldDownloadOnPlay({ id: "preview:s:1" }, undefined)).toBe(false)
  })
})

describe("skipAdsFor", () => {
  it("takes the show's own choice when it has one, else the main switch", () => {
    expect(skipAdsFor(true, false)).toBe(true)
    expect(skipAdsFor(false, true)).toBe(false)
    expect(skipAdsFor(null, true)).toBe(true)
    expect(skipAdsFor(undefined, false)).toBe(false)
  })
})

describe("skippingAnyFor", () => {
  const off = {
    skipAds: false,
    skipOwnPlugs: false,
    skipPromos: false,
    skipCredits: false,
  }

  it("is on when any one of the four sorts is skipped", () => {
    expect(skippingAnyFor(undefined, off)).toBe(false)
    expect(skippingAnyFor(undefined, { ...off, skipPromos: true })).toBe(true)
    expect(skippingAnyFor(undefined, { ...off, skipCredits: true })).toBe(true)
    expect(skippingAnyFor(undefined, { ...off, skipOwnPlugs: true })).toBe(true)
  })

  it("lets the show's own choice replace the first two switches", () => {
    const on = { ...off, skipAds: true, skipOwnPlugs: true }
    expect(skippingAnyFor({ skipAds: false, skipPlugs: false }, on)).toBe(false)
    expect(skippingAnyFor({ skipAds: false, skipPlugs: null }, on)).toBe(true)
  })

  it("keeps a show's promos when the show's own ad choice is off", () => {
    const promos = { ...off, skipAds: true, skipPromos: true }
    expect(skippingAnyFor({ skipAds: false, skipPlugs: false }, promos)).toBe(
      false,
    )
    expect(skippingAnyFor({ skipAds: true, skipPlugs: false }, promos)).toBe(
      true,
    )
    expect(skippingAnyFor({ skipAds: null, skipPlugs: false }, promos)).toBe(
      true,
    )
    expect(
      skippingAnyFor(
        { skipAds: false, skipPlugs: false },
        { ...promos, skipCredits: true },
      ),
    ).toBe(true)
  })
})

describe("downloadedCount", () => {
  it("counts finished and moving downloads, not failed ones", () => {
    const map = mapFromList([
      info({ episodeId: "a", state: "downloaded" }),
      info({ episodeId: "b", state: "downloading" }),
      info({ episodeId: "c", state: "queued" }),
      info({ episodeId: "d", state: "failed" }),
    ])
    expect(downloadedCount(map)).toBe(3)
    expect(downloadedCount({})).toBe(0)
  })

  it("is the number on Library's row and at the head of its page", () => {
    // The page counted its rows, a failed one with them: "9" there and "10 episodes" here.
    for (const file of ["useLibraryLinks.ts", "Downloads.tsx"]) {
      const code = readFileSync(
        resolve(__dirname, "../../podcasts", file),
        "utf8",
      )
      expect(code).toContain("= useDownloadCount()")
    }
  })
})

describe("downloadedIdsKey", () => {
  const moving = (bytes: number) =>
    mapFromList([
      info({ episodeId: "a", state: "downloading", bytes, expected: 100 }),
      info({ episodeId: "b", state: "downloaded" }),
    ])

  it("progress alone does not change the downloaded ids", () => {
    expect(downloadedIdsKey(moving(10))).toBe(downloadedIdsKey(moving(60)))
    // A new map with the same finished downloads, in another order, reads the same.
    const reversed = mapFromList([
      info({ episodeId: "b", state: "downloaded", updatedAt: 5 }),
      info({ episodeId: "a", state: "queued" }),
    ])
    expect(downloadedIdsKey(reversed)).toBe(downloadedIdsKey(moving(10)))
  })

  it("changes when a download finishes, and when a finished one goes", () => {
    const before = downloadedIdsKey(moving(99))
    const finished = mapFromList([
      info({ episodeId: "a", state: "downloaded" }),
      info({ episodeId: "b", state: "downloaded" }),
    ])
    expect(downloadedIdsKey(finished)).not.toBe(before)
    const removed = applyChange(finished, {
      episodeId: "b",
      state: "none",
    })
    expect(downloadedIdsKey(removed)).not.toBe(downloadedIdsKey(finished))
    expect(downloadedIdsKey({})).not.toBe(before)
  })

  it("does not count a failed, queued or moving download", () => {
    const map = mapFromList([
      info({ episodeId: "a", state: "failed" }),
      info({ episodeId: "b", state: "queued" }),
      info({ episodeId: "c", state: "downloading" }),
    ])
    expect(downloadedIdsKey(map)).toBe(downloadedIdsKey({}))
  })

  it("cannot mistake one id for two", () => {
    const one = mapFromList([info({ episodeId: "a,b", state: "downloaded" })])
    const two = mapFromList([
      info({ episodeId: "a", state: "downloaded" }),
      info({ episodeId: "b", state: "downloaded" }),
    ])
    expect(downloadedIdsKey(one)).not.toBe(downloadedIdsKey(two))
  })
})

describe("downloadedIds", () => {
  it("lists the finished downloads' episodes in order", () => {
    const map = mapFromList([
      info({ episodeId: "c", state: "downloaded" }),
      info({ episodeId: "a", state: "downloaded" }),
      info({ episodeId: "b", state: "downloading" }),
    ])
    expect(downloadedIds(map)).toEqual(["a", "c"])
    expect(downloadedIds({})).toEqual([])
  })
})

describe("finishedIdsReader", () => {
  const moving = (bytes: number) =>
    mapFromList([
      info({ episodeId: "a", state: "downloading", bytes, expected: 100 }),
      info({ episodeId: "b", state: "downloaded" }),
    ])

  it("gives the very same set while only progress changes", () => {
    const read = finishedIdsReader()
    const first = read(moving(10))
    expect(first).toEqual(new Set(["b"]))
    expect(read(moving(40))).toBe(first)
    expect(read(moving(90))).toBe(first)
  })

  it("gives a new set when a download finishes or goes", () => {
    const read = finishedIdsReader()
    const first = read(moving(10))
    const done = applyChange(
      moving(100),
      info({ episodeId: "a", state: "downloaded" }),
    )
    const second = read(done)
    expect(second).not.toBe(first)
    expect(second).toEqual(new Set(["a", "b"]))
    const gone = applyChange(done, { episodeId: "b", state: "none" })
    expect(read(gone)).toEqual(new Set(["a"]))
  })

  it("gives the same set for the same map, and an empty one for none", () => {
    const read = finishedIdsReader()
    const map = moving(10)
    expect(read(map)).toBe(read(map))
    expect(finishedIdsReader()({})).toEqual(new Set())
  })

  it("keeps one reader's set apart from another's", () => {
    const one = finishedIdsReader()
    const two = finishedIdsReader()
    expect(one(moving(1))).not.toBe(two(moving(1)))
  })
})

describe("the count and the id set of the downloads not failed", () => {
  const at = (bytes: number) =>
    mapFromList([
      info({ episodeId: "a", state: "downloading", bytes, expected: 100 }),
      info({ episodeId: "b", state: "downloaded" }),
      info({ episodeId: "c", state: "failed" }),
    ])

  it("keep their value through progress steps", () => {
    const read = notFailedIdsReader()
    const first = read(at(10))
    expect(first).toEqual(new Set(["a", "b"]))
    expect(downloadedCount(at(10))).toBe(2)
    expect(read(at(50))).toBe(first)
    expect(read(at(90))).toBe(first)
    expect(downloadedCount(at(90))).toBe(2)
  })

  it("change when a download starts, fails or goes", () => {
    const read = notFailedIdsReader()
    const first = read(at(10))
    const failed = applyChange(
      at(10),
      info({ episodeId: "a", state: "failed" }),
    )
    expect(read(failed)).toEqual(new Set(["b"]))
    const started = applyChange(
      failed,
      info({ episodeId: "d", state: "queued" }),
    )
    expect(read(started)).toEqual(new Set(["b", "d"]))
    expect(read(started)).not.toBe(first)
  })
})
