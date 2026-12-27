// LOFI-FORK: the podcasts section's transcript page (see FORK.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  CLOSED_GATE,
  CLOSE_SETTLE_MS,
  OPEN_SETTLE_MS,
  type TranscriptEffect,
  type TranscriptEvent,
  type TranscriptGate,
  step,
} from "./transcriptGate"

function ev(type: TranscriptEvent["type"], at: number): TranscriptEvent {
  return { type, at }
}

/** Feeds the events in order and returns every effect and the last gate. */
function run(
  events: readonly TranscriptEvent[],
  from: TranscriptGate = CLOSED_GATE,
) {
  let gate = from
  const effects: TranscriptEffect[] = []
  for (const event of events) {
    const result = step(gate, event)
    gate = result.gate
    effects.push(result.effect)
  }
  return { gate, effects }
}

describe("the transcript gate: one step at a time", () => {
  it("four presses in a row push once", () => {
    const { effects, gate } = run([
      ev("open", 0),
      ev("open", 10),
      ev("open", 20),
      ev("open", 30),
    ])
    expect(effects).toEqual(["push", null, null, null])
    expect(gate.state).toBe("opening")
  })

  it("presses while the page is up push nothing", () => {
    const { effects, gate } = run([
      ev("open", 0),
      ev("shown", 100),
      ev("open", 5000),
    ])
    expect(effects).toEqual(["push", null, null])
    expect(gate.state).toBe("open")
  })

  it("closes once, however often Close is pressed", () => {
    const { effects, gate } = run([
      ev("open", 0),
      ev("shown", 100),
      ev("close", 2000),
      ev("close", 2010),
      ev("close", 2020),
    ])
    expect(effects).toEqual(["push", null, "back", null, null])
    expect(gate.state).toBe("closing")
  })

  it("lets the listener out even when the gate thinks the page is not there", () => {
    expect(step(CLOSED_GATE, ev("close", 5)).effect).toBe("back")
  })

  it("drops a press made while the page leaves, and opens again once it has settled", () => {
    const { effects, gate } = run([
      ev("open", 0),
      ev("shown", 100),
      ev("close", 2000),
      // The page's screen is unmounted at once, the native fade is still running.
      ev("gone", 2010),
      ev("open", 2100),
    ])
    expect(effects).toEqual(["push", null, "back", null, null])
    expect(gate.state).toBe("closing")
    const later = run([ev("timeout", 2500), ev("open", 2600)], gate)
    expect(later.effects).toEqual([null, "push"])
  })

  it("frees the gate when the page goes away without Close (the player was cleared)", () => {
    const { gate } = run([ev("open", 0), ev("shown", 100), ev("gone", 300)])
    expect(gate.state).toBe("closed")
  })

  it("frees the gate when the push never showed the page", () => {
    const { effects, gate } = run([ev("open", 0), ev("timeout", 1500)])
    expect(effects).toEqual(["push", null])
    expect(gate.state).toBe("closed")
    expect(step(gate, ev("open", 1600)).effect).toBe("push")
  })

  it("a timeout changes nothing while the page is up", () => {
    const shown = run([ev("open", 0), ev("shown", 100)]).gate
    expect(step(shown, ev("timeout", 9000)).gate).toBe(shown)
  })

  it("a page that shows after its timeout is open again", () => {
    const { gate } = run([
      ev("open", 0),
      ev("timeout", 1500),
      ev("shown", 1700),
    ])
    expect(gate.state).toBe("open")
  })

  it("never gets stuck: any run of events ends in a state that frees itself", () => {
    const types: TranscriptEvent["type"][] = [
      "open",
      "close",
      "shown",
      "gone",
      "timeout",
    ]
    let seed = 7
    const next = () => (seed = (seed * 16807) % 2147483647)
    for (let round = 0; round < 200; round++) {
      let gate = CLOSED_GATE
      let at = 0
      for (let i = 0; i < 12; i++) {
        at += 10
        gate = step(gate, ev(types[next() % types.length] ?? "open", at)).gate
      }
      // A timeout frees an opening or a closing gate, so the next press can open the page.
      const freed = step(gate, ev("timeout", at + 5000)).gate
      if (freed.state === "opening" || freed.state === "closing") {
        throw new Error(`stuck in ${freed.state}`)
      }
    }
  })
})

describe("the module's one gate", () => {
  type Gates = typeof import("./transcriptGate")

  function fakeRouter(canGoBack = true) {
    return {
      push: vi.fn<(href: "/podcasts/transcript") => void>(),
      back: vi.fn<() => void>(),
      canGoBack: vi.fn(() => canGoBack),
      replace: vi.fn<(href: "/podcasts") => void>(),
    }
  }

  let gates: Gates

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.resetModules()
    gates = await import("./transcriptGate")
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it("a double press pushes the page once", () => {
    const router = fakeRouter()
    gates.openTranscript(router)
    gates.openTranscript(router)
    expect(router.push).toHaveBeenCalledTimes(1)
    expect(router.push).toHaveBeenCalledWith("/podcasts/transcript")
  })

  it("says the page covers the player from the press until it is closed", () => {
    const router = fakeRouter()
    expect(gates.transcriptCovers()).toBe(false)
    gates.openTranscript(router)
    expect(gates.transcriptCovers()).toBe(true)
    gates.transcriptShown()
    expect(gates.transcriptCovers()).toBe(true)
    gates.closeTranscript(router)
    // Going away: the player under it is coming back, so a real swipe on it counts again.
    expect(gates.transcriptCovers()).toBe(false)
  })

  it("covers the player when the page was opened some other way", () => {
    gates.transcriptShown()
    expect(gates.transcriptCovers()).toBe(true)
    gates.transcriptGone()
    expect(gates.transcriptCovers()).toBe(false)
  })

  it("closing goes back once, and the next press waits for the fade to end", () => {
    const router = fakeRouter()
    gates.openTranscript(router)
    gates.transcriptShown()
    gates.closeTranscript(router)
    gates.closeTranscript(router)
    gates.transcriptGone()
    expect(router.back).toHaveBeenCalledTimes(1)
    gates.openTranscript(router)
    expect(router.push).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(CLOSE_SETTLE_MS)
    gates.openTranscript(router)
    expect(router.push).toHaveBeenCalledTimes(2)
  })

  describe("the player under the page", () => {
    /** A page that has faded in, and what the router found when it was asked to go back. */
    function pageUp() {
      const router = fakeRouter()
      const seenAsItGoes: boolean[] = []
      router.back.mockImplementation(() => {
        seenAsItGoes.push(!gates.transcriptOver())
      })
      gates.openTranscript(router)
      gates.transcriptShown()
      return { router, seenAsItGoes }
    }

    it("is in sight until the page has faded in, and again before it fades out", () => {
      const { router, seenAsItGoes } = pageUp()
      expect(gates.transcriptOver()).toBe(false)
      gates.transcriptArrived()
      expect(gates.transcriptOver()).toBe(true)
      gates.closeTranscript(router)
      expect(seenAsItGoes).toEqual([true])
    })

    it("is out of sight when it goes with the page, however often Close is pressed", () => {
      const { router, seenAsItGoes } = pageUp()
      gates.transcriptArrived()
      gates.closeTranscript(router, true)
      gates.closeTranscript(router)
      expect(seenAsItGoes).toEqual([false])
      expect(gates.transcriptOver()).toBe(true)
      gates.transcriptGone()
      expect(gates.transcriptOver()).toBe(false)
    })

    it("is in sight when the page went away without Close", () => {
      pageUp()
      gates.transcriptArrived()
      gates.transcriptGone()
      expect(gates.transcriptOver()).toBe(false)
    })

    it("is in sight when the page is said to be there after Close", () => {
      const { router } = pageUp()
      gates.closeTranscript(router)
      gates.transcriptArrived()
      expect(gates.transcriptOver()).toBe(false)
    })

    it("hears of each change once", () => {
      const heard = vi.fn()
      const stop = gates.watchTranscript(heard)
      const { router } = pageUp()
      expect(heard).toHaveBeenCalledTimes(0)
      gates.transcriptArrived()
      gates.transcriptArrived()
      expect(heard).toHaveBeenCalledTimes(1)
      gates.closeTranscript(router)
      gates.transcriptGone()
      expect(heard).toHaveBeenCalledTimes(2)
      stop()
      gates.transcriptShown()
      gates.transcriptArrived()
      expect(heard).toHaveBeenCalledTimes(2)
    })
  })

  it("goes to the podcasts home when there is nothing to go back to", () => {
    const router = fakeRouter(false)
    gates.closeTranscript(router)
    expect(router.back).not.toHaveBeenCalled()
    expect(router.replace).toHaveBeenCalledWith("/podcasts")
  })

  it("a push the native stack dropped frees the gate after the timeout", () => {
    const router = fakeRouter()
    gates.openTranscript(router)
    vi.advanceTimersByTime(OPEN_SETTLE_MS - 1)
    gates.openTranscript(router)
    expect(router.push).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    gates.openTranscript(router)
    expect(router.push).toHaveBeenCalledTimes(2)
  })

  it("hammering the button cannot push the end of the wait further away", () => {
    const router = fakeRouter()
    gates.openTranscript(router)
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(OPEN_SETTLE_MS / 10)
      gates.openTranscript(router)
    }
    expect(router.push).toHaveBeenCalledTimes(2)
  })

  it("a router that throws leaves the gate to its timer", () => {
    const router = fakeRouter()
    router.push.mockImplementation(() => {
      throw new Error("no navigator")
    })
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    gates.openTranscript(router)
    expect(warn).toHaveBeenCalled()
    vi.advanceTimersByTime(OPEN_SETTLE_MS)
    expect(gates.transcriptCovers()).toBe(false)
    warn.mockRestore()
  })
})
