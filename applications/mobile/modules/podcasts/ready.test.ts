import { describe, expect, it } from "vitest"

import {
  DEFAULT_RIDE_MINUTES,
  RIDE_CHOICES,
  type ReadyEntry,
  parseRideMinutes,
  readyLine,
  readySeconds,
  ridePlan,
} from "./ready"

const MIN = 60
function entry(
  id: string,
  state: ReadyEntry["state"],
  minutes: number | null,
  downloadable = true,
): ReadyEntry {
  return {
    id,
    state,
    secondsLeft: minutes === null ? null : minutes * MIN,
    downloadable,
  }
}

describe("readySeconds", () => {
  it("is what is left of all that is on the phone, the playing episode counted once", () => {
    const queue = [
      entry("p", "finished", 30),
      entry("a", "finished", 12),
      entry("b", "none", 50),
      entry("c", "downloading", 20),
      entry("d", "finished", null),
    ]
    expect(readySeconds(entry("p", "finished", 30), queue)).toBe(42 * MIN)
    expect(readySeconds(null, [entry("a", "none", 30)])).toBe(0)
  })
  it("is 0 exactly when the line says no time", () => {
    for (const state of ["finished", "downloading", "none"] as const) {
      const queue = [entry("a", state, 30)]
      expect(readyLine(null, queue).includes("30m")).toBe(
        readySeconds(null, queue) > 0,
      )
    }
  })
})

describe("readyLine while offline", () => {
  it("leaves out saving, since nothing is saving", () => {
    const line = readyLine(
      null,
      [entry("a", "finished", 30), entry("b", "downloading", 30)],
      { offline: true },
    )
    expect(line).toBe("1 episode ready · 30m")
  })

  it("says nothing saved yet when only downloads are waiting", () => {
    expect(
      readyLine(null, [entry("a", "downloading", 30)], { offline: true }),
    ).toBe("Nothing saved yet")
  })
})

describe("readyLine against the ride", () => {
  const ride = 60 * MIN
  it("says Up Next is shorter than the ride", () => {
    expect(
      readyLine(null, [entry("a", "finished", 20)], { rideSeconds: ride }),
    ).toBe("1 episode ready · 20m · Up Next is shorter than your ride")
  })

  it("counts episodes that are not saved yet", () => {
    expect(
      readyLine(null, [entry("a", "none", 20)], { rideSeconds: ride }),
    ).toBe("Nothing saved yet · Up Next is shorter than your ride")
  })

  it("says nothing extra when the ride is covered", () => {
    expect(
      readyLine(null, [entry("a", "finished", 70)], { rideSeconds: ride }),
    ).toBe("1 episode ready · 1h 10m")
  })

  it("stays empty with nothing at all", () => {
    expect(readyLine(null, [], { rideSeconds: ride })).toBe("")
  })
})

describe("readyLine", () => {
  it("is empty with nothing playing and nothing queued", () => {
    expect(readyLine(null, [])).toBe("")
  })

  it("counts every episode on the phone and adds up their time left", () => {
    expect(
      readyLine(entry("p", "finished", 52), [
        entry("a", "none", 30),
        entry("b", "finished", 30),
        entry("c", "finished", 30),
      ]),
    ).toBe("3 ready, one in the player · 1h 52m")
  })

  it("says so when only the one in the player is on the phone", () => {
    expect(
      readyLine(entry("p", "finished", 52), [entry("a", "none", 30)]),
    ).toBe("1 ready, the one in the player · 52m")
  })

  it("does not name the one in the player when it is not on the phone", () => {
    expect(
      readyLine(entry("p", "none", 52), [entry("a", "finished", 30)]),
    ).toBe("1 episode ready · 30m")
  })

  it("says one episode in the singular", () => {
    expect(readyLine(null, [entry("a", "finished", 24)])).toBe(
      "1 episode ready · 24m",
    )
  })

  it("keeps saying what is ready while others download", () => {
    expect(
      readyLine(null, [
        entry("a", "finished", 24),
        entry("b", "downloading", 30),
        entry("c", "downloading", 30),
      ]),
    ).toBe("1 episode ready · 24m · saving 2 more")
  })

  it("says how many are saving when none is ready yet", () => {
    expect(
      readyLine(null, [
        entry("a", "downloading", 30),
        entry("b", "downloading", 30),
        entry("c", "none", 30),
      ]),
    ).toBe("Saving 2 of 3")
  })

  it("says nothing is saved when Up Next has items and none is on the phone", () => {
    expect(readyLine(null, [entry("a", "none", 30)])).toBe("Nothing saved yet")
  })

  it("counts an episode of unknown length as an episode with no minutes", () => {
    expect(readyLine(null, [entry("a", "finished", null)])).toBe(
      "1 episode ready",
    )
    expect(
      readyLine(null, [
        entry("a", "finished", null),
        entry("b", "finished", 5),
      ]),
    ).toBe("2 episodes ready · 5m")
  })

  it("counts the playing episode once when Up Next still lists it", () => {
    const playing = entry("p", "finished", 30)
    expect(readyLine(playing, [entry("p", "finished", 30)])).toBe(
      "1 ready, the one in the player · 30m",
    )
  })

  it("counts the playing episode when it is the only one", () => {
    expect(readyLine(entry("p", "finished", 10), [])).toBe(
      "1 ready, the one in the player · 10m",
    )
  })
})

describe("ridePlan", () => {
  it("is empty with nothing playing and nothing queued", () => {
    expect(ridePlan(null, [], 60 * MIN)).toEqual([])
  })

  it("picks episodes in order until the saved time reaches the ride", () => {
    expect(
      ridePlan(
        null,
        [
          entry("a", "none", 30),
          entry("b", "none", 30),
          entry("c", "none", 30),
        ],
        60 * MIN,
      ),
    ).toEqual(["a", "b"])
  })

  it("plans the playing episode once when Up Next still lists it", () => {
    const playing = entry("p", "none", 10)
    expect(
      ridePlan(
        playing,
        [entry("p", "none", 10), entry("a", "none", 30)],
        60 * MIN,
      ),
    ).toEqual(["p", "a"])
  })

  it("starts from the playing episode", () => {
    expect(
      ridePlan(entry("p", "none", 20), [entry("a", "none", 30)], 45 * MIN),
    ).toEqual(["p", "a"])
  })

  it("counts what is already on the phone or downloading", () => {
    expect(
      ridePlan(
        entry("p", "finished", 30),
        [
          entry("a", "downloading", 20),
          entry("b", "none", 30),
          entry("c", "none", 30),
        ],
        60 * MIN,
      ),
    ).toEqual(["b"])
  })

  it("has nothing to do when the ride is already covered", () => {
    expect(
      ridePlan(
        null,
        [entry("a", "finished", 90), entry("b", "none", 30)],
        60 * MIN,
      ),
    ).toEqual([])
  })

  it("counts an episode of unknown length as 20 minutes", () => {
    expect(
      ridePlan(
        null,
        [
          entry("a", "none", null),
          entry("b", "none", null),
          entry("c", "none", null),
          entry("d", "none", null),
        ],
        60 * MIN,
      ),
    ).toEqual(["a", "b", "c"])
    expect(
      ridePlan(
        null,
        [entry("a", "finished", null), entry("b", "none", 30)],
        30 * MIN,
      ),
    ).toEqual(["b"])
  })

  it("skips an episode that cannot be downloaded and does not count it", () => {
    expect(
      ridePlan(
        null,
        [
          entry("a", "none", 40, false),
          entry("b", "none", 40),
          entry("c", "none", 40),
        ],
        60 * MIN,
      ),
    ).toEqual(["b", "c"])
  })
})

describe("parseRideMinutes", () => {
  it("reads one of the choices", () => {
    for (const minutes of RIDE_CHOICES) {
      expect(parseRideMinutes(String(minutes))).toBe(minutes)
    }
  })

  it("falls back to 60 for nothing or anything else", () => {
    expect(DEFAULT_RIDE_MINUTES).toBe(60)
    expect(parseRideMinutes(null)).toBe(60)
    expect(parseRideMinutes("")).toBe(60)
    expect(parseRideMinutes("50")).toBe(60)
    expect(parseRideMinutes("abc")).toBe(60)
  })

  it("offers 30, 45, 60, 90 and 120 minutes", () => {
    expect(RIDE_CHOICES).toEqual([30, 45, 60, 90, 120])
  })
})
