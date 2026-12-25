// LOFI-FORK: tests for the speed's menu of both players (see FORK.md).
import { describe, expect, it } from "vitest"

import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

import { type SpeedMenuNow, chooseSpeed, speedEntries } from "./speedMenu"

const NOW: SpeedMenuNow = {
  usual: [1, 1.2, 1.5, 1.8, 2],
  present: 1,
  only: null,
}

const rows = (entries: readonly TapMenuEntry[]): TapMenuEntry[] =>
  entries.flatMap((entry) => (entry.entries ? rows(entry.entries) : [entry]))
const titles = (now: SpeedMenuNow) =>
  rows(speedEntries(now)).map(({ title }) => title)
const checked = (now: SpeedMenuNow) =>
  rows(speedEntries(now)).flatMap(({ title, on }) => (on ? [title] : []))

describe("the speed's menu", () => {
  it("has the usual speeds with a check at the present one, and the way to all others", () => {
    expect(titles(NOW)).toEqual([
      "1×",
      "1.2×",
      "1.5×",
      "1.8×",
      "2×",
      "Other Speed…",
    ])
    expect(checked(NOW)).toEqual(["1×"])
  })

  it("puts a present speed that is none of them in its place", () => {
    expect(titles({ ...NOW, present: 1.35 }).slice(0, 4)).toEqual([
      "1×",
      "1.2×",
      "1.35×",
      "1.5×",
    ])
    expect(checked({ ...NOW, present: 1.35 })).toEqual(["1.35×"])
    expect(titles({ ...NOW, present: 0.8 })[0]).toBe("0.8×")
    expect(titles({ ...NOW, present: 3 }).at(-2)).toBe("3×")
  })

  it("takes a speed with crumbs for the one it is", () => {
    // Swift hands on 1.2 as 1.2000000476837158.
    const now = { ...NOW, present: 1.2000000476837158 }
    expect(titles(now)).toEqual(titles(NOW))
    expect(checked(now)).toEqual(["1.2×"])
  })

  it("asks for this show only where a show can keep a speed", () => {
    expect(titles(NOW)).not.toContain("Only This Show")
    expect(titles({ ...NOW, only: false }).slice(-2)).toEqual([
      "Only This Show",
      "Other Speed…",
    ])
    expect(checked({ ...NOW, only: false })).toEqual(["1×"])
    expect(checked({ ...NOW, only: true })).toEqual(["1×", "Only This Show"])
  })

  it("has each choice once by its id", () => {
    const ids = rows(speedEntries({ ...NOW, only: true })).map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("does what was chosen", () => {
    const done: string[] = []
    const does = {
      change: (speed: number) => void done.push(`speed ${speed}`),
      only: () => void done.push("only"),
      other: () => void done.push("other"),
    }
    for (const { id } of rows(
      speedEntries({ ...NOW, present: 1.35, only: false }),
    ))
      chooseSpeed(id, does)
    expect(done).toEqual([
      "speed 1",
      "speed 1.2",
      "speed 1.35",
      "speed 1.5",
      "speed 1.8",
      "speed 2",
      "only",
      "other",
    ])
  })
})
