// LOFI-FORK: an app that starts on an open iPhone Duo has its tab bar (TabBarGuard.swift, see
// FORK.md). The guard reaches into react-native-screens, so a newer one has to be looked at again.
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const tabs = "node_modules/react-native-screens/ios/tabs/host/"
const host = read(`${tabs}RNSTabsHostComponentView.mm`)
/** What the library does when its tabs come onto the screen. */
const arrives = /- \(void\)didMoveToWindow\n\{([\s\S]*?)\n\}/.exec(host)?.[1]

describe("the tab bar of an app that starts on an open iPhone Duo", () => {
  it("still needs the guard: the library does not size the tabs' view itself", () => {
    // It does from 4.31.0 on. Then TabBarGuard.swift can go, and this test with it.
    expect(arrives).toContain("addChildViewController:_controller")
    expect(arrives).not.toContain("_controller.view.frame")
  })

  it("gets its size before the tabs are put on the screen", () => {
    const guard = read("modules/podcasts/ios/TabBarGuard.swift")
    expect(host).toContain("@implementation RNSTabsHostComponentView")
    expect(read(`${tabs}RNSTabsHostComponentView.h`)).toMatch(
      /@property [^;]*RNSTabBarController \*controller;/,
    )
    expect(guard).toContain('NSClassFromString("RNSTabsHostComponentView")')
    expect(guard).toContain('value(forKey: "controller")')
    expect(guard.indexOf("tabs.view.frame = host.bounds")).toBeGreaterThan(0)
    expect(guard.indexOf("tabs.view.frame = host.bounds")).toBeLessThan(
      guard.indexOf("before(host, arrives)"),
    )
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "TabBarGuard.install()",
    )
  })
})
