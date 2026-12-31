// LOFI-FORK: Books has no tab bar, and opens from every tab (see FORK.md).
//
// Books used to be shown by hiding three of the four tabs. The router draws nothing at all while the
// tab in front is a hidden one, so choosing Books in New, where the app opens, left it black.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const tabs = readFileSync(
  path.join(__dirname, "../app/(root)/podcasts/(tabs)/_layout.tsx"),
  "utf8",
)

/** What stands in the opening tags of `<name …>`. */
function openings(name: string): string[] {
  const tag = new RegExp(`<${name.replaceAll(".", "\\.")}\\s([^>]*)>`, "g")
  return [...tabs.matchAll(tag)].map((match) => match[1] ?? "")
}

describe("the tab bar while Books is shown", () => {
  it("goes as a whole, at once", () => {
    const [bar = ""] = openings("NativeTabs")
    expect(tabs).toContain('const books = useSection() === "books"')
    expect(bar).toContain("hidden={books}")
    expect(bar).toContain("disableHiddenAnimation")
  })

  it("never hides one tab alone, as that one can be in front", () => {
    const triggers = openings("NativeTabs.Trigger")
    expect(triggers.map((tab) => /name="(.*?)"/.exec(tab)?.[1])).toEqual([
      "(home)",
      "(new)",
      "(library)",
      "(search)",
    ])
    for (const tab of triggers) expect(tab).not.toMatch(/\bhidden\b/)
  })
})
