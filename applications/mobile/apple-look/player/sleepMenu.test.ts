// LOFI-FORK: tests for the sleep timer's menu of both players (see FORK.md).
import { describe, expect, it } from "vitest"

import { type TapMenuEntry } from "@/modules/podcasts/tapMenuEntries"

import { type SleepMenuNow, chooseSleep, sleepEntries } from "./sleepMenu"

const ENDS = [
  { id: "chapter", title: "End of Chapter", chosen: false },
  { id: "episode", title: "End of Episode", chosen: false },
]
const OFF: SleepMenuNow = { on: false, adds: false, ends: ENDS, minutes: null }

const rows = (entries: readonly TapMenuEntry[]): TapMenuEntry[] =>
  entries.flatMap((entry) => (entry.entries ? rows(entry.entries) : [entry]))
const titles = (now: SleepMenuNow) =>
  rows(sleepEntries(now)).map(({ title }) => title)
const checked = (now: SleepMenuNow) =>
  rows(sleepEntries(now)).flatMap(({ title, on }) => (on ? [title] : []))

describe("the sleep timer's menu", () => {
  it("has the ends, then the minutes, then the way to one's own", () => {
    expect(titles(OFF)).toEqual([
      "End of Chapter",
      "End of Episode",
      "5 Minutes",
      "10 Minutes",
      "15 Minutes",
      "30 Minutes",
      "45 Minutes",
      "60 Minutes",
      "Other Time…",
    ])
    expect(checked(OFF)).toEqual([])
  })

  it("begins with turning it off and five minutes more while it runs", () => {
    const counts = { ...OFF, on: true, adds: true, minutes: 15 }
    expect(titles(counts).slice(0, 3)).toEqual([
      "Turn Off",
      "Add 5 Minutes",
      "End of Chapter",
    ])
    expect(checked(counts)).toEqual(["15 Minutes"])
  })

  it("cannot add minutes to the end of a chapter", () => {
    const [chapter, episode] = ENDS
    const now: SleepMenuNow = {
      ...OFF,
      on: true,
      ends: [{ ...chapter!, chosen: true }, episode!],
    }
    expect(titles(now).slice(0, 2)).toEqual(["Turn Off", "End of Chapter"])
    expect(checked(now)).toEqual(["End of Chapter"])
  })

  it("puts one's own minutes in their place while they run", () => {
    const own = { ...OFF, on: true, adds: true, minutes: 25 }
    expect(titles(own)).toContain("25 Minutes")
    expect(titles(own).indexOf("25 Minutes")).toBe(
      titles(own).indexOf("15 Minutes") + 1,
    )
    expect(checked(own)).toEqual(["25 Minutes"])
    expect(titles({ ...own, minutes: 90 }).at(-2)).toBe("90 Minutes")
    expect(titles({ ...own, minutes: 1 })).toContain("1 Minute")
  })

  it("leaves the ends out where there are none", () => {
    const entries = sleepEntries({ ...OFF, ends: [] })
    expect(entries.every(({ entries: inside }) => inside!.length > 0)).toBe(
      true,
    )
    expect(rows(entries)[0]!.title).toBe("5 Minutes")
  })

  it("does what was chosen", () => {
    const done: string[] = []
    const does = {
      off: () => void done.push("off"),
      add: () => void done.push("add"),
      end: (id: string) => void done.push(`end ${id}`),
      minutes: (count: number) => void done.push(`${count}`),
      other: () => void done.push("other"),
    }
    const now = { ...OFF, on: true, adds: true, minutes: 25 }
    for (const { id } of rows(sleepEntries(now))) chooseSleep(id, does)
    expect(done).toEqual([
      "off",
      "add",
      "end chapter",
      "end episode",
      ..."5 10 15 25 30 45 60".split(" "),
      "other",
    ])
  })
})
