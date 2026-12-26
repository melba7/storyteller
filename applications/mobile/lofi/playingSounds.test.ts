import { describe, expect, it } from "vitest"

import { playingSounds } from "./playingSounds"

describe("playingSounds", () => {
  it("lists what plays now, then what was stopped in this book", () => {
    expect(
      playingSounds({
        playingSounds: ["rain", "fireplace"],
        stoppedSounds: ["crowd"],
      }),
    ).toEqual([
      { sound: "rain", name: "Rain", stopped: false },
      { sound: "fireplace", name: "A fire", stopped: false },
      { sound: "crowd", name: "Crowd", stopped: true },
    ])
  })

  it("lists a sound once, as stopped, while it fades out", () => {
    expect(
      playingSounds({ playingSounds: ["rain"], stoppedSounds: ["rain"] }),
    ).toEqual([{ sound: "rain", name: "Rain", stopped: true }])
  })

  it("is empty when nothing plays and nothing was stopped", () => {
    expect(playingSounds({ playingSounds: [], stoppedSounds: [] })).toEqual([])
  })

  it("copes with a status from an older app without the lists", () => {
    expect(playingSounds({})).toEqual([])
  })
})
