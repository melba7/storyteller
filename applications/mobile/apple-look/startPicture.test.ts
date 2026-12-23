// LOFI-FORK: the way from the start picture to the first page (apple-look/startPicture.ts, see
// FORK.md). On film every start showed an empty page in between, and on a closed iPhone Duo the
// page's switch stood under the strip of buttons for its first frames.
import { readFileSync } from "node:fs"
import path from "node:path"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { leaveStartPicture } from "./startPicture"

const told = vi.hoisted(() => ({ hide: 0, frames: [] as (() => void)[] }))

vi.mock("expo-router", () => ({ SplashScreen: { hide: () => told.hide++ } }))
vi.mock("react-native-worklets", () => ({
  scheduleOnUI: (work: () => void) => {
    work()
  },
  scheduleOnRN: (work: () => void) => {
    work()
  },
}))
vi.stubGlobal("requestAnimationFrame", (then: () => void) =>
  told.frames.push(then),
)

/** The phone draws its next frame. */
function frame() {
  for (const then of told.frames.splice(0)) then()
}

const provider = readFileSync(
  path.join(__dirname, "..", "components", "StorytellerProvider.tsx"),
  "utf8",
)

describe("the start picture", () => {
  beforeEach(() => {
    told.hide = 0
    told.frames = []
  })

  // The page reaches iOS after the first frame at the latest, and iOS has laid it out by the third.
  it("stays until iOS has the first page on the screen", () => {
    leaveStartPicture()
    expect(told.hide).toBe(0)
    frame()
    expect(told.hide).toBe(0)
    frame()
    expect(told.hide).toBe(0)
    frame()
    expect(told.hide).toBe(1)
    frame()
    expect(told.hide).toBe(1)
  })

  it("goes only that way, for the page and for a start that failed", () => {
    expect(provider).not.toMatch(/SplashScreen/)
    expect(provider).toMatch(
      /useEffect\(\(\) => \{\s*if \(ready \|\| migrationError\) leaveStartPicture\(\)\s*\}, \[ready, migrationError\]\)/,
    )
    const setup = provider.slice(
      provider.indexOf("async function setup()"),
      provider.indexOf("}, [dispatch, getPreferences, updatePreference])"),
    )
    // The database's own failure, anything else that fails, and the way that works.
    expect(setup.match(/setMigrationError\(\{/g)).toHaveLength(2)
    expect(setup).toMatch(
      /\.catch\(\(e: unknown\) => \{[\s\S]*setMigrationError/,
    )
    expect(setup.match(/setReady\(true\)/g)).toHaveLength(1)
  })
})

describe("the first page", () => {
  it("knows what iOS keeps free at the sides before it is drawn", () => {
    const sides = provider.search(
      /if \(initialWindowMetrics\)\s+Uniwind\.updateInsets\(initialWindowMetrics\.insets\)/,
    )
    expect(sides).toBeGreaterThan(0)
    expect(sides).toBeLessThan(provider.indexOf("setReady(true)"))
  })
})
