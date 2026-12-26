// LOFI-FORK: the tab bar is there when the app starts on an open iPhone Duo and when the phone was
// opened in the reader (TabBarGuard.swift, see FORK.md). The guard reaches into react-native-screens,
// so a newer one has to be looked at again.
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

  it("has it, too, after the reader saw the phone open", () => {
    const guard = read("modules/podcasts/ios/TabBarGuard.swift")
    // A page over the tabs takes them off the screen. iOS tells them the new size there, while
    // their view still has the old one, and then hides the bar for good.
    expect(guard).toContain('NSClassFromString("RNSTabBarController")')
    expect(read(`${tabs}RNSTabBarController.h`)).toMatch(
      /@interface RNSTabBarController : UITabBarController/,
    )
    const sized = guard.indexOf(
      "host.frame = CGRect(origin: .zero, size: size)",
    )
    expect(sized).toBeGreaterThan(guard.indexOf("view.window == nil"))
    expect(sized).toBeLessThan(guard.indexOf("host.layoutIfNeeded()"))
    expect(guard.indexOf("host.layoutIfNeeded()")).toBeLessThan(
      guard.indexOf("before(tabs, grows, size, coordinator)"),
    )
    // Nothing of the library's own is in the way. A version that has some is to be looked at again.
    expect(read(`${tabs}RNSTabBarController.mm`)).not.toContain(
      "viewWillTransitionToSize",
    )
  })

  it("stands in its place, too, when iOS laid it out as large as the screen", () => {
    // It did so now and then when the phone was opened under a menu that was still opening.
    const guard = read("modules/podcasts/ios/TabBarGuard.swift")
    expect(guard).toContain(
      "tabs.tabBar.frame.size == view.bounds.size else { return }",
    )
    // While the phone is opened, when that has ended, and once more a moment later.
    expect(guard.split("putRight(tabs)")).toHaveLength(4)
    expect(guard).toMatch(/alongsideTransition: \{ _ in putRight\(tabs\) \}/)
    const told = guard.indexOf("before(tabs, grows, size, coordinator)")
    expect(guard.indexOf("moves.animate(")).toBeGreaterThan(told)
  })

  it("is guarded from the app's start", () => {
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "TabBarGuard.install()",
    )
  })
})
