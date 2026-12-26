// LOFI-FORK: the podcasts section's automatic downloads (see FORK.md).
import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8")

// The screen and the run are not importable here (the database and the native module are not),
// so the wiring is read from the source, as coming.test.ts does for what never waits.
describe("the switch for the Mac's copies on mobile data", () => {
  it("has the phone look at Up Next as soon as it is changed", () => {
    expect(read("./automaticRun.ts")).toMatch(
      /export async function lookAheadInUpNext/,
    )
    const downloads = read("../../apple-look/settings/useDownloadSettings.ts")
    expect(downloads).toMatch(/lookAheadInUpNext/)
    // After the setting is saved, so the look reads the new value, and only for this switch.
    expect(downloads).toMatch(
      /saveSettings\(next\)[\s\S]*copiesOnMobileData[\s\S]*lookAheadInUpNext\(\)/,
    )
  })
})
