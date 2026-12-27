// LOFI-FORK: the short line that says what was just done (see FORK.md).
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { describe, expect, it, vi } from "vitest"

import { TOAST_MS, UNDO_MS, UNDO_SPOKEN_MS, createToasts } from "./toastStore"

function setup() {
  const waiting: { run: () => void; ms: number; off: boolean }[] = []
  const clock = { now: 0 }
  const toasts = createToasts(
    (run, ms) => {
      const one = { run, ms, off: false }
      waiting.push(one)
      return () => {
        one.off = true
      }
    },
    () => clock.now,
  )
  return { toasts, waiting, clock }
}

describe("the line that says what was done", () => {
  it("goes by itself, and later when it offers Undo", () => {
    const { toasts, waiting } = setup()
    toasts.show({ text: "Saved" })
    expect(waiting[0]?.ms).toBe(TOAST_MS)
    waiting[0]?.run()
    expect(toasts.get()).toBeNull()
    toasts.show({ text: "Archived", undo: () => {} })
    expect(waiting[1]?.ms).toBe(UNDO_MS)
  })

  it("is gone before the file of an episode taken out of Up Next is", () => {
    // Undo in the last second brought the episode back without its download.
    const ahead = readFileSync(
      resolve(__dirname, "../modules/podcasts/ios/PodcastDownloadAhead.swift"),
      "utf8",
    )
    const seconds = Number(/undoSeconds = ([\d.]+)/.exec(ahead)?.[1])
    expect(seconds * 1000).toBeGreaterThan(UNDO_MS)
    expect(seconds * 1000).toBeGreaterThan(UNDO_SPOKEN_MS)
    // Every look waits for it, not only the first one after Up Next changed: a download that ends
    // inside those seconds looks as well.
    expect(ahead).toContain("systemUptime < undoStandsUntil")
    expect(ahead).not.toContain("undoStands:")
  })

  it("waits as long when a tap on it opens Up Next", () => {
    const { toasts, waiting } = setup()
    toasts.show({ text: "Playing Next", upNext: true })
    expect(waiting[0]?.ms).toBe(UNDO_MS)
  })

  it("shows one at a time, and a new one stays its own time", () => {
    const { toasts, waiting } = setup()
    toasts.show({ text: "Saved" })
    toasts.show({ text: "Added to Up Next" })
    expect(toasts.get()?.text).toBe("Added to Up Next")
    expect(waiting[0]?.off).toBe(true)
    expect(waiting[1]?.off).toBe(false)
  })

  it("takes back what was done once, and is gone", () => {
    const { toasts } = setup()
    const undo = vi.fn()
    toasts.show({ text: "Archived", undo })
    toasts.undo()
    toasts.undo()
    expect(undo).toHaveBeenCalledTimes(1)
    expect(toasts.get()).toBeNull()
  })

  it("waits longer for somebody who has to find its Undo by ear", () => {
    const { toasts, waiting } = setup()
    toasts.show({ text: "Archived", undo: () => {} })
    const { key } = toasts.get()!
    toasts.stay(key, UNDO_SPOKEN_MS)
    expect(waiting.map(({ ms, off }) => [ms, off])).toEqual([
      [UNDO_MS, true],
      [UNDO_SPOKEN_MS, false],
    ])
    // The answer about VoiceOver came late: another line is there by then.
    toasts.show({ text: "Saved" })
    toasts.stay(key, UNDO_SPOKEN_MS)
    expect(waiting.at(-1)).toMatchObject({ ms: TOAST_MS, off: false })
  })

  it("gets no new time from a page that takes it over", () => {
    const { toasts, waiting, clock } = setup()
    toasts.show({ text: "Removed from Up Next", undo: () => {} })
    const { key } = toasts.get()!
    toasts.stay(key, UNDO_SPOKEN_MS)
    // With VoiceOver, the player is closed ten seconds later: now the tabs draw the line.
    clock.now = 10_000
    toasts.stay(key, UNDO_SPOKEN_MS)
    expect(waiting.at(-1)).toMatchObject({
      ms: UNDO_SPOKEN_MS - 10_000,
      off: false,
    })
  })

  it("is drawn in one place, the one on top", () => {
    const { toasts } = setup()
    const tabsGone = toasts.addHost(1)
    const playerGone = toasts.addHost(2)
    expect(toasts.top()).toBe(2)
    playerGone()
    expect(toasts.top()).toBe(1)
    tabsGone()
    expect(toasts.top()).toBeNull()
  })
})
