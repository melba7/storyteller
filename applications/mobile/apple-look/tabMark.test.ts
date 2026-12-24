// LOFI-FORK: at a start the mark in the tab bar stands on the open tab at once (TabMarkGuard.swift,
// see FORK.md). The guard reaches into react-native-screens, so a newer one has to be looked at
// again: does it choose the first tab without an animation itself?
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const library = read(
  "node_modules/react-native-screens/ios/tabs/host/RNSTabBarController.mm",
)

describe("the mark in the tab bar", () => {
  it("still needs the guard: the library lets iOS slide it before the bar is there", () => {
    expect(library).toContain("@implementation RNSTabBarController")
    expect(library).toMatch(
      /- \(void\)reactMountingTransactionDidMount\n\{[^}]*\[self performContainerUpdate\];/,
    )
    expect(library).toMatch(
      /- \(void\)performContainerUpdate\n\{[^}]*\[self updateSelectedViewControllerIfNeeded\];/,
    )
    expect(library).not.toContain("performWithoutAnimation")
  })

  it("does not slide as long as the tabs are on no screen, and does afterwards", () => {
    const guard = read("modules/podcasts/ios/TabMarkGuard.swift")
    expect(guard).toContain('NSClassFromString("RNSTabBarController")')
    expect(guard).toContain(
      'NSSelectorFromString("reactMountingTransactionDidMount")',
    )
    expect(guard).toMatch(
      /if tabs\.viewIfLoaded\?\.window == nil \{\s*UIView\.performWithoutAnimation \{ before\(tabs, mounted\) \}\s*\} else \{\s*before\(tabs, mounted\)\s*\}/,
    )
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "TabMarkGuard.install()",
    )
  })
})
