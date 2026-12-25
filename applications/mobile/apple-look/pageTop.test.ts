// LOFI-FORK: a page's title stands in the row of the bar's buttons, and comes back after a fold or
// a turn (PageTitleGuard.swift, PageTopGuard.swift, see FORK.md). The guards reach into
// react-native-screens and React Native, so newer ones have to be looked at again: do they know the
// title in the buttons' row, and does a page at its top stay there by itself?
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const bar = read(
  "node_modules/react-native-screens/ios/RNSScreenStackHeaderConfig.mm",
)
const list = read(
  "node_modules/react-native/React/Fabric/Mounting/ComponentViews/ScrollView",
  "RCTEnhancedScrollView.mm",
)

describe("a page's title", () => {
  it("still needs the guard: the library gives it a row of its own", () => {
    expect(bar).toContain("+ (void)updateViewController:(UIViewController *)vc")
    expect(bar).toMatch(
      /navitem\.largeTitleDisplayMode =\s*config\.largeTitle \? UINavigationItemLargeTitleDisplayModeAlways/,
    )
    expect(bar).not.toContain("LargeTitleDisplayModeInline")
  })

  it("stands in the buttons' row, but only on the app's own pages", () => {
    const guard = read("modules/podcasts/ios/PageTitleGuard.swift")
    expect(guard).toContain('NSClassFromString("RNSScreenStackHeaderConfig")')
    expect(guard).toContain(
      'NSSelectorFromString("updateViewController:withConfig:animated:")',
    )
    expect(guard).toContain("fillsIn && mode == .always ? .inline : mode")
  })
})

describe("a page at its top", () => {
  it("still hears of each step it is scrolled", () => {
    expect(list).toContain("@implementation RCTEnhancedScrollView")
    expect(list).toMatch(
      /- \(void\)scrollViewDidScroll:\(__unused UIScrollView \*\)scrollView\n\{\s*(\/\/[^\n]*\s*)*\}/,
    )
    const guard = read("modules/podcasts/ios/PageTopGuard.swift")
    expect(guard).toContain('NSClassFromString("RCTEnhancedScrollView")')
    expect(guard).toContain('NSSelectorFromString("scrollViewDidScroll:")')
  })
})

describe("both guards", () => {
  it("stand from the app's start", () => {
    const start = read("modules/podcasts/ios/PodcastsAppDelegate.swift")
    expect(start).toContain("PageTitleGuard.install()")
    expect(start).toContain("PageTopGuard.install()")
  })
})
