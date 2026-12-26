// LOFI-FORK: what an episode's page says of its download, transcript and ads (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  adsFoundLine,
  episodeStatus,
  loadedWords,
  settledFacts,
} from "./episodeStatus"
import type { AdsInfo, DownloadInfo, TranscriptInfo } from "./index"

const download = (
  state: DownloadInfo["state"],
  more: Partial<DownloadInfo> = {},
): DownloadInfo => ({ episodeId: "a", state, updatedAt: 0, ...more })
const transcript = (
  state: TranscriptInfo["state"],
  more: Partial<TranscriptInfo> = {},
): TranscriptInfo => ({ episodeId: "a", state, ...more })
const ads = (
  state: AdsInfo["state"],
  more: Partial<AdsInfo> = {},
): AdsInfo => ({ episodeId: "a", state, ...more })

const onPhone = download("downloaded", { bytes: 49_000_000 })
const words = (parts: Parameters<typeof episodeStatus>[0]) =>
  episodeStatus(parts).words

describe("the line under an episode's buttons", () => {
  it("is empty while nothing happens", () => {
    const made = transcript("done")
    for (const rest of [
      {},
      { download: onPhone },
      { download: onPhone, transcript: made },
      { download: onPhone, transcript: made, ads: ads("found", { count: 3 }) },
      { download: onPhone, transcript: made, ads: ads("noAds") },
      {
        download: onPhone,
        transcript: made,
        ads: ads("found", { prepared: true }),
      },
      { download: onPhone, transcript: transcript("unsupported") },
      {
        download: onPhone,
        transcript: made,
        ads: ads("unavailable", { reason: "Apple Intelligence is off" }),
      },
    ]) {
      expect(words(rest)).toBe("")
    }
  })

  it("says how much of a download has come", () => {
    const loading = download("downloading", {
      bytes: 12_100_000,
      expected: 49_200_000,
    })
    expect(episodeStatus({ download: loading })).toEqual({
      words: "12 of 49 MB",
      spoken: "Downloading, 12 of 49 MB",
    })
    const begun = download("downloading", { bytes: 0, expected: 49_200_000 })
    expect(words({ download: begun })).toBe("0 of 49 MB")
    // Its size is not known.
    expect(words({ download: download("downloading") })).toBe("Downloading")
    expect(words({ download: download("queued") })).toBe("Waiting to download")
  })

  it("says what went wrong", () => {
    expect(words({ download: download("failed") })).toBe("The download failed")
    expect(
      words({ download: download("failed", { reason: "No connection" }) }),
    ).toBe("No connection")
    const failed = transcript("failed", { reason: "Out of space" })
    expect(words({ download: onPhone, transcript: failed })).toBe(
      "Out of space",
    )
    expect(
      words({
        download: onPhone,
        transcript: transcript("done"),
        ads: ads("unavailable", { reason: "Finding ads stopped: code 7" }),
      }),
    ).toBe("Ad check paused. Trying again soon")
  })

  it("says that the transcript is being made and then that ads are looked for", () => {
    const making = transcript("transcribing", { percent: 40 })
    expect(words({ download: onPhone, transcript: making })).toBe(
      "Transcribing 40%",
    )
    expect(
      words({ download: onPhone, transcript: making, ads: ads("waiting") }),
    ).toBe("Transcribing 40%")
    expect(
      words({
        download: onPhone,
        transcript: transcript("done"),
        ads: ads("finding"),
      }),
    ).toBe("Finding ads")
  })
})

describe("loadedWords", () => {
  it("writes both numbers in the unit of the whole", () => {
    expect(loadedWords(0, 49_200_000)).toBe("0 of 49 MB")
    expect(loadedWords(300_000_000, 1_240_000_000)).toBe("0.3 of 1.2 GB")
    expect(loadedWords(400_000, 900_000)).toBe("400 of 900 KB")
    // The server said too little.
    expect(loadedWords(60_000_000, 49_200_000)).toBe("49 of 49 MB")
  })
})

describe("the line under Ads in This Episode", () => {
  it("says how many there are and who found them", () => {
    expect(adsFoundLine(3, ads("found"))).toBe("3 ads · Found on this phone")
    expect(adsFoundLine(1, ads("found", { prepared: true }))).toBe(
      "1 ad · Found on your Mac",
    )
    expect(adsFoundLine(3, ads("found", { macMarks: true }))).toBe(
      "3 ads · Found on your Mac",
    )
  })

  it("says when some parts were not checked", () => {
    expect(adsFoundLine(2, ads("found", { unchecked: true }))).toBe(
      "2 ads · Found on this phone. Couldn’t check some parts",
    )
  })
})

describe("what is settled and has no section of its own", () => {
  const facts = (parts: Partial<Parameters<typeof settledFacts>[0]>) =>
    settledFacts({
      download: onPhone,
      transcript: transcript("done"),
      ads: undefined,
      transcriptUrl: null,
      inPlayer: false,
      ...parts,
    }).map(({ label, value }) => `${label}: ${value}`)

  it("names the transcript when no section does", () => {
    expect(facts({})).toEqual([])
    const unsupported = transcript("unsupported")
    expect(facts({ transcript: unsupported })).toEqual([
      "Transcript: Language not supported",
    ])
    const url = "https://feeds.example/1.vtt"
    expect(facts({ transcript: undefined, transcriptUrl: url })).toEqual([
      "Transcript: From the show",
    ])
    // In the player its section is there and says so.
    expect(
      facts({ transcript: undefined, transcriptUrl: url, inPlayer: true }),
    ).toEqual([])
  })

  it("says that there are no ads, and why none can be found", () => {
    expect(facts({ ads: ads("noAds") })).toEqual(["Ads: None found"])
    expect(facts({ ads: ads("noAds", { prepared: true }) })).toEqual([
      "Ads: None found by your Mac",
    ])
    expect(facts({ ads: ads("noAds", { unchecked: true }) })).toEqual([
      "Ads: None found. Couldn’t check some parts",
    ])
    const off = ads("unavailable", { reason: "Apple Intelligence is off" })
    expect(facts({ ads: off })).toEqual([
      "Ads: Can’t be found: Apple Intelligence is off",
    ])
    expect(facts({ ads: ads("found", { count: 2 }) })).toEqual([])
    expect(facts({ download: undefined, ads: ads("noAds") })).toEqual([])
  })
})

describe("every state of an episode on the phone", () => {
  const nothing = { transcriptUrl: null, inPlayer: false }
  /** Where a state is said: the line, Information, or a section of its own. */
  const places = (known: Parameters<typeof episodeStatus>[0], own: boolean) =>
    [
      episodeStatus(known).words !== "",
      settledFacts({ ...known, ...nothing }).length > 0,
      own,
    ].filter(Boolean)

  it("of its transcript is said in one place", () => {
    for (const state of [
      "waiting",
      "transcribing",
      "done",
      "unsupported",
      "failed",
    ] as const) {
      const known = { download: onPhone, transcript: transcript(state) }
      expect(places(known, state === "done"), state).toHaveLength(1)
    }
  })

  it("of its ads is said in one place", () => {
    for (const info of [
      ads("waiting"),
      ads("finding"),
      ads("found", { count: 2 }),
      ads("noAds"),
      ads("unavailable", { reason: "Needs iOS 26" }),
      ads("unavailable", { reason: "The transcript could not be read" }),
      ads("unavailable"),
    ]) {
      const known = {
        download: onPhone,
        transcript: transcript("done"),
        ads: info,
      }
      expect(
        places(known, info.state === "found"),
        JSON.stringify(info),
      ).toHaveLength(1)
    }
  })
})
