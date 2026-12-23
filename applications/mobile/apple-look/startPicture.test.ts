// LOFI-FORK: the way from the start picture to the first page (components/StorytellerProvider.tsx,
// see FORK.md). On film every start showed an empty page in between, and on a closed iPhone Duo
// the page's switch stood under the strip of buttons for its first frames.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const provider = readFileSync(
  path.join(__dirname, "..", "components", "StorytellerProvider.tsx"),
  "utf8",
)
const hides = [...provider.matchAll(/SplashScreen\.hide(Async)?\(\)/g)]

describe("the start picture", () => {
  it("goes when the first page, or the failure, has been drawn", () => {
    expect(hides).toHaveLength(1)
    expect(provider).toMatch(
      /useEffect\(\(\) => \{\s*if \(ready \|\| migrationError\) SplashScreen\.hideAsync\(\)\s*\}, \[ready, migrationError\]\)/,
    )
  })

  it("goes for every end of the start: the page and both failures", () => {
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
