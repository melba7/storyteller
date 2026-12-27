// LOFI-FORK: the podcasts section's player (see FORK.md).
//
// WindowGuard.swift takes the app's window from its scene and puts it back when an iPhone Duo was
// opened while the player slid up. iOS then can tell the player's page that it will disappear and, in
// the same moment, that it will appear. The first is what a player that leaves says too, so the second
// has to tell the gate that it stayed.
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { runInNewContext } from "node:vm"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const LAYOUT = readFileSync(
  resolve(__dirname, "../../app/(root)/podcasts/_layout.tsx"),
  "utf8",
)

describe("a player whose page is shown anew", () => {
  const router = {
    push: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
    replace: vi.fn(),
  }
  let gates: typeof import("./playerGate")
  /** What the layout does when iOS says that the player's page disappears or appears. */
  let page: (closing: boolean) => void

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    vi.clearAllMocks()
    gates = await import("./playerGate")
    const covers = await import("./transcriptGate")
    const body = /transitionStart: \(event[^)]*\) => \{(.*?)\n {2}\},/s.exec(
      LAYOUT,
    )?.[1]
    const listener = runInNewContext(`(event) => {${body}\n}`, {
      playerLeaving: gates.playerLeaving,
      playerStayed: gates.playerStayed,
      transcriptCovers: covers.transcriptCovers,
    }) as (event: object) => void
    page = (closing) => listener({ data: { closing } })
    gates.openPlayer(router)
    gates.playerShown()
    page(false)
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it("is still up, and closes at the first tap", () => {
    page(true)
    page(false)
    expect(gates.playerIsUp()).toBe(true)
    gates.closePlayer(router)
    expect(router.back).toHaveBeenCalledTimes(1)
  })

  it("is still up two seconds later", () => {
    page(true)
    page(false)
    vi.advanceTimersByTime(2000)
    expect(gates.playerIsUp()).toBe(true)
  })

  it("is gone when it was closed, and a tap meanwhile opens the next one", () => {
    gates.closePlayer(router)
    page(true)
    gates.openPlayer(router)
    expect(gates.playerIsUp()).toBe(false)
    gates.playerGone()
    page(false)
    expect(router.push).toHaveBeenCalledTimes(2)
    gates.playerShown()
    expect(gates.playerIsUp()).toBe(true)
  })
})
