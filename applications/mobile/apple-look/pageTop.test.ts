// LOFI-FORK: a page's title stands in the row of the bar's buttons, and comes back after a fold or
// a turn, and a tab's first page changes at once (PageTitleGuard.swift, PageTopGuard.swift,
// FirstPageGuard.swift, see FORK.md). The guards reach into react-native-screens and React Native,
// so newer ones have to be looked at again: do they know the title in the buttons' row, does a page
// at its top stay there by itself, does a tap on the chosen tab end at the top with the whole bar,
// and does a hidden tab change its first page without a move?
import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { SCREENS, filesWith } from "./lookRules"

const read = (...parts: string[]) =>
  readFileSync(path.join(__dirname, "..", ...parts), "utf8")

const bar = read(
  "node_modules/react-native-screens/ios/RNSScreenStackHeaderConfig.mm",
)
const stack = read("node_modules/react-native-screens/ios/RNSScreenStack.mm")
const scroller = read(
  "node_modules/react-native-screens/ios/UIScrollView+RNScreens.mm",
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

  it("is drawn by the page itself beside the strip, where the bar draws none", () => {
    expect(SCREENS.get(path.join("podcasts", "ScreenBar.tsx"))).toMatch(
      /inPage =\s*large && titleOver\(\{ strip, search, window \}\) !== null/,
    )
    // The bar of a tab's page and of a list. In a sheet iOS draws the title.
    const large = filesWith(/<(ScreenBar|LargeTitleBar)\s[^>]*?\blarge\b/)
    expect(large).toContain(path.join("podcasts", "Home.tsx"))
    // New's title is in the grid that the page scrolls, and a list's own page is given its list.
    const inPart: Record<string, string> = {
      "podcasts/Discover.tsx": "podcasts/LatestGrid.tsx",
      "podcasts/ListPage.tsx": "podcasts/ListHead.tsx",
      "components/BookGrid.tsx": "apple-look/books/BooksGrid.tsx",
    }
    for (const file of large) {
      const part = inPart[file.split(path.sep).join("/")] ?? file
      expect(SCREENS.get(path.normalize(part)), file).toMatch(
        /<PageTitle\b|<BelowBar title=/,
      )
    }
  })

  it("is not drawn twice where iOS puts a search field under it", () => {
    // Both ask the same rule.
    for (const file of ["podcasts/ScreenBar.tsx", "apple-look/PageTitle.tsx"]) {
      expect(SCREENS.get(path.normalize(file)), file).toMatch(
        /\btitleOver\(\{ strip, search, window \}\)/,
      )
    }
    const withField = filesWith(/<ScreenBar\s[^>]*?\bsearch\b/)
    expect(withField).toHaveLength(2)
    for (const file of withField) {
      expect(SCREENS.get(file), file).toMatch(/<PageTitle\s[^>]*?\bsearch\b/)
    }
  })
})

describe("a search field under the title", () => {
  it("ends where the page's content does, beside a strip as well", () => {
    // iOS gives a page no way to say it. The field goes by the margins of the library's own bar.
    const guard = read("modules/podcasts/ios/SearchFieldGuard.swift")
    expect(guard).toContain('NSClassFromString("RNSNavigationBar")')
    expect(
      read("node_modules/react-native-screens/ios/RNSNavigationBar.mm"),
    ).toMatch(/- \(void\)layoutSubviews\n\{\n\s*\[super layoutSubviews\];/)
    expect(guard).toContain("let search = bar.topItem?.searchController")
    expect(read("modules/podcasts/ios/PodcastsAppDelegate.swift")).toContain(
      "SearchFieldGuard.install()",
    )
  })

  it("tells the page when its X has emptied it, on the open iPhone Duo as well", () => {
    // iOS ends the search there without calling the library, which hears only of a Cancel.
    const guard = read("modules/podcasts/ios/SearchFieldGuard.swift")
    expect(guard).toContain("func didDismissSearchController(")
    expect(guard).toContain('bar.delegate?.searchBar?(bar, textDidChange: "")')
    const library = read(
      "node_modules/react-native-screens/ios/RNSSearchBar.mm",
    )
    expect(library).toContain("_controller.searchBar.delegate = self;")
    expect(library).not.toContain("_controller.delegate")
    expect(library).toMatch(
      /textDidChange:\(NSString \*\)searchText\n\{\n\s*\[self emitOnChangeTextEventWithText:_controller\.searchBar\.text\];/,
    )
  })
})

describe("the account's button", () => {
  it("stands in a glass of its own beside the page's buttons", () => {
    // iOS puts neighbours into one glass unless one of them says that it shares none. A space
    // between them does nothing: the library lays one without a place at the end of the bar.
    expect(SCREENS.get(path.normalize("podcasts/ScreenBar.tsx"))).toMatch(
      /cloneElement\(\w+, \{ separateBackground: true \}\)/,
    )
    expect(filesWith(/Toolbar\.Spacer/)).toEqual([])
    expect(
      read(
        "node_modules/expo-router/build/layouts/stack-utils/toolbar/shared.js",
      ),
    ).toContain("sharesBackground: !separateBackground")
    expect(
      read("node_modules/react-native-screens/ios/RNSBarButtonItem.mm"),
    ).toContain("self.sharesBackground = [sharesBackgroundNum boolValue]")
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

describe("a tap on the chosen tab", () => {
  it("still asks the page to go to its top the way that the guard follows", () => {
    expect(scroller).toContain("- (BOOL)rnscreens_scrollToTop")
    expect(stack).toContain("[scrollView rnscreens_scrollToTop]")
    const guard = read("modules/podcasts/ios/PageTopGuard.swift")
    expect(guard).toContain('NSSelectorFromString("rnscreens_scrollToTop")')
  })
})

describe("the left half of a page", () => {
  it("has no blurred band over its rows, and a page's own choice stays", () => {
    const guard = read("modules/podcasts/ios/PageTopGuard.swift")
    expect(guard).toContain(
      "if isLeftHalf { list.topEdgeEffect.isHidden = true }",
    )
  })
})

describe("a page that grew out of a cover", () => {
  it("still needs the guard: its stack takes every swipe from the edge too", () => {
    // The page has a swipe back of its own (podcasts/ZoomLink.tsx). Where the library answers for
    // the stack's, it never looks at that one, so both began and the page could stay.
    expect(stack).toMatch(
      /\/\/ _UIParallaxTransitionPanGestureRecognizer \(other\.\.\.\)\s*\[self cancelTouchesInParent\];\s*return YES;/,
    )
    expect(stack).not.toContain("preferredTransition")
    const guard = read("modules/podcasts/ios/PageSwipeGuard.swift")
    expect(guard).toContain("stack.interactivePopGestureRecognizer")
    expect(guard).toContain("edge.require(toFail: own)")
  })
})

describe("what the gesture library drags", () => {
  const guard = read("modules/podcasts/ios/PageSwipeGuard.swift")
  const folder = "node_modules/react-native-gesture-handler/apple"

  it("still needs the guard: the library looks for its root twice, then never again", () => {
    // From the root it ends React Native's press under a drag. The rows of Up Next come to life with
    // their page, before that is on the screen, and so a swipe there was a tap as well.
    expect(read(folder, "RNGestureHandlerManager.mm")).toMatch(
      /if \(!isRetry\) \{\s*dispatch_async\(dispatch_get_main_queue\(\), \^\{\s*\[self registerViewWithGestureRecognizerAttachedIfNeeded:childView isRetry:YES\];/,
    )
  })

  it("ends the press in the moment a drag begins, whenever the finger came down", () => {
    // Told by the drag itself, the guard heard nothing of the first swipe after a start, and a
    // highlight opened that was swiped to delete it.
    const pan = read(folder, "Handlers", "RNPanHandler.m")
    expect(pan).toContain(
      "@interface RNBetterPanGestureRecognizer : UIPanGestureRecognizer",
    )
    expect(pan).toMatch(
      /self\.state = UIGestureRecognizerStateBegan;\s*\[self setTranslation:CGPointMake\(0, 0\) inView:self\.view\];/,
    )
    expect(guard).toContain('NSClassFromString("RNBetterPanGestureRecognizer")')
    expect(guard).toContain('NSSelectorFromString("setState:")')
    expect(guard).toMatch(
      /if state == UIGestureRecognizer\.State\.began\.rawValue \{ endPress\(under: drag\.view\) \}/,
    )
  })
})

describe("a tab that comes back with another first page", () => {
  it("still needs the guard: the library asks for a moving change", () => {
    expect(stack).toContain(
      "[_controller setViewControllers:controllers animated:previousTop.view.window != nil]",
    )
    const guard = read("modules/podcasts/ios/FirstPageGuard.swift")
    expect(guard).toContain(
      "#selector(UINavigationController.setViewControllers(_:animated:))",
    )
    expect(guard).toContain("animated && !isNewFirstPage")
  })
})

describe("a page that only gets another place in its stack", () => {
  it("still needs the guard: the library lays a picture over every page React takes out", () => {
    // The switch "Books | Podcasts" touched twice, quickly: the picture stayed on top of the page, and
    // no touch came through any more.
    expect(stack).toMatch(
      /- \(void\)unmountChildComponentView:.*?\[screenChildComponent\.controller addSnapshotToView\];/s,
    )
    expect(stack.match(/[sS]napshot/g)).toHaveLength(2)
    const guard = read("modules/podcasts/ios/MovedPageGuard.swift")
    expect(guard).toContain('NSSelectorFromString("addSnapshotToView")')
    expect(guard).toMatch(
      /pictures\.object\(forKey: page\)\?\.removeFromSuperview\(\)\s*mountBefore\(/,
    )
  })
})

describe("the guards", () => {
  it("stand from the app's start", () => {
    const start = read("modules/podcasts/ios/PodcastsAppDelegate.swift")
    expect(start).toContain("PageTitleGuard.install()")
    expect(start).toContain("PageTopGuard.install()")
    expect(start).toContain("FirstPageGuard.install()")
    expect(start).toContain("MovedPageGuard.install()")
    expect(start).toContain("PageSwipeGuard.install()")
  })
})
