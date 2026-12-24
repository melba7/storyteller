// LOFI-FORK: the podcasts section's full-screen player (see FORK.md).
import { describe, expect, it } from "vitest"

import {
  PLAYER_FALLBACK_BACKGROUND,
  barFraction,
  chipRest,
  chipRowSides,
  playerBackground,
  positionAt,
  progressFraction,
  skipSymbol,
  sleepChip,
  speedChip,
  switchRest,
  transcriptChip,
} from "./playerLook"
import { SKIP_AD_ACCESSIBILITY, SKIP_AD_LABEL } from "./skipAdLook"

describe("playerBackground", () => {
  it("falls back to the dark theme colour without a usable colour", () => {
    expect(playerBackground(null)).toBe(PLAYER_FALLBACK_BACKGROUND)
    expect(playerBackground("")).toBe(PLAYER_FALLBACK_BACKGROUND)
    expect(playerBackground("blue")).toBe(PLAYER_FALLBACK_BACKGROUND)
    expect(playerBackground("#12345")).toBe(PLAYER_FALLBACK_BACKGROUND)
  })

  it("keeps a colour that is already dark", () => {
    expect(playerBackground("#102030")).toBe("#102030")
  })

  it("darkens a bright colour, keeping its hue", () => {
    const result = playerBackground("#ffcc00")
    const r = parseInt(result.slice(1, 3), 16)
    const g = parseInt(result.slice(3, 5), 16)
    const b = parseInt(result.slice(5, 7), 16)
    expect((0.299 * r + 0.587 * g + 0.114 * b) / 255).toBeLessThanOrEqual(0.33)
    expect(r).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(b)
  })

  it("turns white into a dark grey", () => {
    const result = playerBackground("#FFFFFF")
    expect(result).toMatch(/^#[0-9a-f]{6}$/)
    expect(parseInt(result.slice(1, 3), 16)).toBeLessThan(100)
  })
})

describe("the seek bar", () => {
  it("turns a touch into a fraction of the bar", () => {
    expect(barFraction(50, 200)).toBe(0.25)
    expect(barFraction(-10, 200)).toBe(0)
    expect(barFraction(500, 200)).toBe(1)
    expect(barFraction(10, 0)).toBe(0)
  })

  it("turns a fraction into a place in the episode", () => {
    expect(positionAt(0.5, 600)).toBe(300)
    expect(positionAt(2, 600)).toBe(600)
    expect(positionAt(0.5, null)).toBe(0)
  })

  it("fills the bar by how far along the episode is", () => {
    expect(progressFraction(150, 600)).toBe(0.25)
    expect(progressFraction(900, 600)).toBe(1)
    expect(progressFraction(10, null)).toBe(0)
  })
})

describe("skipSymbol", () => {
  it("is the numbered symbol for the lengths that have one", () => {
    expect(skipSymbol("back", 15)).toBe("gobackward.15")
    expect(skipSymbol("ahead", 30)).toBe("goforward.30")
    expect(skipSymbol("ahead", 90)).toBe("goforward.90")
  })
  it("is the plain arrow for any other length", () => {
    expect(skipSymbol("back", 20)).toBe("gobackward")
    expect(skipSymbol("ahead", 0)).toBe("goforward")
  })
})

describe("the player's chips", () => {
  it("say the speed big, and in full to a screen reader", () => {
    expect(speedChip(1.2)).toEqual({
      big: "1.2×",
      label: "Speed",
      accessibilityLabel: "Playback speed 1.2x",
    })
    expect(speedChip(1).big).toBe("1×")
    expect(speedChip(2).big).toBe("2×")
  })

  it("show the moon while no sleep timer is set", () => {
    expect(sleepChip(null, { kind: "none" })).toEqual({
      label: "Sleep",
      accessibilityLabel: "Sleep timer, off",
    })
  })

  it("show the whole minutes left while a sleep timer is set", () => {
    const countdown = { kind: "countdown", endsAt: 0 } as const
    expect(sleepChip(30 * 60, countdown).big).toBe("30m")
    expect(sleepChip(61, countdown).big).toBe("2m")
    expect(sleepChip(0, countdown).big).toBe("1m")
    expect(sleepChip(720 * 60, countdown).big).toBe("720m")
    expect(sleepChip(754, countdown).accessibilityLabel).toBe(
      "Sleep timer, 12:34 left",
    )
    expect(sleepChip(null, { kind: "endOfEpisode" }).big).toBe("End")
  })

  it("have the words Skip ad and Transcript", () => {
    expect(SKIP_AD_LABEL).toBe("Skip ad")
    expect(SKIP_AD_ACCESSIBILITY).toMatch(/^Skip ad\./)
    expect(transcriptChip).toEqual({
      label: "Transcript",
      accessibilityLabel: "Transcript",
    })
  })

  it("rest on a see-through white, so they show on the gradient's foot", () => {
    expect(chipRest("#ffffff")).toBe("#ffffff24")
    expect(chipRest("#000000")).toBe("#ffffff4d")
  })

  it("have more light under a chapter's switch when the phone is light", () => {
    expect(switchRest("#ffffff", true)).toBe("#ffffff99")
    expect(switchRest("#ffffff", false)).toBe(chipRest("#ffffff"))
    expect(switchRest("#000000", true)).toBe(chipRest("#000000"))
  })

  it("line up with the controls above them", () => {
    // Upright, and before the row is measured: the controls' 32 points each side.
    expect(chipRowSides(null, 375)).toEqual({ left: 32, right: 32 })
    expect(chipRowSides(375, 375)).toEqual({ left: 32, right: 32 })
    // The folded Duo, whose strip takes room at the right.
    expect(chipRowSides(414, 466)).toEqual({ left: 32, right: 32 })
    // A column beside the artwork, whose left side is half as wide.
    expect(chipRowSides(327, 653)).toEqual({ left: 16, right: 32 })
  })
})
