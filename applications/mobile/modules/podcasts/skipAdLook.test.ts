// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
import { describe, expect, it } from "vitest"

import { ROW, SKIP_AD } from "@/apple-look/player/playerPlan"

import { SKIP_NOTE_MS, type SkipNote, skipNoteText } from "./ads"
import {
  MISSED_AD_NOTE,
  SKIP_AD_LABEL,
  adPlaying,
  missedAdNote,
  missedAdNoteShown,
  placeAfterAd,
  skipNoteLine,
} from "./skipAdLook"

describe("the Skip ad button", () => {
  it("is labelled Skip ad and is a comfortable touch target", () => {
    expect(SKIP_AD_LABEL).toBe("Skip Ad")
    expect(ROW.last).toBeGreaterThanOrEqual(44)
    expect(SKIP_AD.touch).toBeGreaterThanOrEqual(76)
  })

  it("is filled only while the playhead is in an ad", () => {
    const marks = [
      { left: 0.1, width: 0.05 },
      { left: 0.5, width: 0.1 },
    ]
    expect(adPlaying(marks, 120, 1200)).toBe(true)
    expect(adPlaying(marks, 179, 1200)).toBe(true)
    // The end of an ad is no ad any more.
    expect(adPlaying(marks, 181, 1200)).toBe(false)
    expect(adPlaying(marks, 60, 1200)).toBe(false)
    expect(adPlaying(marks, 120, null)).toBe(false)
    expect(adPlaying([], 120, 1200)).toBe(false)
  })
})

describe("placeAfterAd, for the player that has not loaded its episode yet", () => {
  const marks = [
    { left: 0.1, width: 0.05 },
    { left: 0.15, width: 0.05 },
    { left: 0.5, width: 0.1 },
  ]

  it("is the end of the ad that the playhead is in", () => {
    expect(placeAfterAd(marks, 600, 1000)).toBeCloseTo(600 + 30)
    expect(placeAfterAd(marks, 520, 1000)).toBeCloseTo(600)
  })

  it("goes past ads that touch each other in one step", () => {
    expect(placeAfterAd(marks, 120, 1000)).toBeCloseTo(200)
  })

  it("is 30 seconds ahead where no ad is known, also while the length is not known", () => {
    expect(placeAfterAd(marks, 10, 1000)).toBe(40)
    expect(placeAfterAd([], 10, null)).toBe(40)
  })
})

describe("skipNoteLine", () => {
  const note: SkipNote = {
    episodeId: "1",
    start: 60,
    length: 33,
    kind: "ad",
    shownAt: 0,
  }

  it("says how long the skipped ad was, in a line that fits between the times", () => {
    expect(skipNoteLine(note)).toBe("Skipped a 33s ad")
    expect(skipNoteLine({ ...note, length: 90 })).toBe("Skipped a 1:30 ad")
  })

  it("keeps the longer words for what is no plain ad", () => {
    const plug: SkipNote = { ...note, kind: "promo" }
    expect(skipNoteLine(plug)).toBe(skipNoteText(plug))
    const last: SkipNote = {
      ...note,
      ended: { episodeId: "0", showTitle: "A Show" },
    }
    expect(skipNoteLine(last)).toBe(skipNoteText(last))
  })
})

describe("missedAdNote", () => {
  it("shows nothing when the phone knew the ad (the skip event has its own note)", () => {
    expect(missedAdNote({ to: 500, known: true }, 1000)).toBeNull()
  })

  it("says it jumped 30 seconds and noted a missed ad when the phone knew none", () => {
    expect(missedAdNote({ to: 530, known: false }, 1000)).toEqual({
      text: "Jumped 30s. Missed ad noted.",
      shownAt: 1000,
    })
    expect(MISSED_AD_NOTE).toBe("Jumped 30s. Missed ad noted.")
  })

  it("shows nothing when nothing is loaded", () => {
    expect(missedAdNote(null, 1000)).toBeNull()
  })
})

describe("missedAdNoteShown", () => {
  it("stays as long as the skipped-ad note does", () => {
    const note = missedAdNote({ to: 1, known: false }, 10_000)
    expect(missedAdNoteShown(note, 10_000 + SKIP_NOTE_MS - 1)).toBe(true)
    expect(missedAdNoteShown(note, 10_000 + SKIP_NOTE_MS)).toBe(false)
    expect(missedAdNoteShown(null, 10_000)).toBe(false)
  })
})
