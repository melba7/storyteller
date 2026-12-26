// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A page that stands at its top still stands there after the phone was folded, opened or turned.
// iOS gives the page another bar then, and React Native lays the page out a moment later, so the
// page kept a few points of the old bar's height: its title had become the small one or was gone,
// and a light band lay across the top. Now a page that stood at its top goes back there until both
// are done. One that Mo has scrolled, or has a finger on, is left alone.
//
// A tap on the chosen tab brings its page to the top. The bar hides while a page is scrolled down
// and comes back on the way up, and with it the top lies higher. react-native-screens went to the
// top that it saw when it was asked, so the title was cut. Now the page goes on until it is there,
// and in a page of two halves both go. The left one has no blurred band over it.

import UIKit

@MainActor
enum PageTopGuard {
  private typealias Told = @convention(c) (UIScrollView, Selector) -> Void

  /// What is known of one page's list.
  @MainActor
  private final class Place {
    /// The window that `atTop` was seen in.
    var window = CGSize.zero
    var list = CGSize.zero
    var atTop = false
    /// The window is another one, and bar and page have not settled in it yet.
    var isMoving = false
    var isAsked = false
    var settles: Task<Void, Never>?
    /// The top that the list is on its way to, after a tap on the chosen tab.
    var goal: CGFloat?
    var hasOpenedTitle = false
    var climb: Task<Void, Never>?
  }

  private static var key: UInt8 = 0
  /// So long after the last change of its size a page counts as settled.
  private static let settled: UInt64 = 700_000_000
  /// So long after it was sent to a top a page still follows the bar to a higher one.
  private static let climbs: UInt64 = 1_200_000_000

  /// Called once, while the app launches.
  static func install() {
    guard let list = NSClassFromString("RCTEnhancedScrollView") else { return }
    // React Native's scroll view hears of each step it is scrolled, and does nothing with it.
    let scrolled = NSSelectorFromString("scrollViewDidScroll:")
    if let method = class_getInstanceMethod(list, scrolled) {
      let look: @convention(block) (UIScrollView, UIScrollView) -> Void = { list, _ in
        changed(list)
      }
      method_setImplementation(method, imp_implementationWithBlock(look))
    }
    for name in ["adjustedContentInsetDidChange", "layoutSubviews"] {
      let told = NSSelectorFromString(name)
      guard let method = class_getInstanceMethod(list, told) else { continue }
      let before = unsafeBitCast(method_getImplementation(method), to: Told.self)
      let then: @convention(block) (UIScrollView) -> Void = { list in
        before(list, told)
        changed(list)
      }
      // Only in this class: the methods may be UIScrollView's own.
      class_replaceMethod(
        list, told, imp_implementationWithBlock(then), method_getTypeEncoding(method))
    }
    // A tap on the chosen tab (react-native-screens, UIScrollView+RNScreens.mm).
    let toTop = NSSelectorFromString("rnscreens_scrollToTop")
    if let method = class_getInstanceMethod(UIScrollView.self, toTop) {
      let go: @convention(block) (UIScrollView) -> Bool = { list in goUp(list) }
      method_setImplementation(method, imp_implementationWithBlock(go))
    }
  }

  private static func known(_ list: UIScrollView) -> Place {
    if let place = objc_getAssociatedObject(list, &key) as? Place { return place }
    let new = Place()
    objc_setAssociatedObject(list, &key, new, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
    return new
  }

  private static func changed(_ list: UIScrollView) {
    guard list.contentInsetAdjustmentBehavior != .never, let window = list.window else { return }
    let place = known(list)
    if place.window != window.bounds.size {
      // The first window that a list is in is not another one.
      place.isMoving = place.window != .zero
      place.window = window.bounds.size
      settle(place)
    } else if place.isMoving, place.list != list.bounds.size {
      settle(place)
    }
    if place.list != list.bounds.size { clearEdge(of: list) }
    place.list = list.bounds.size
    // The finger has the last word.
    if list.isTracking {
      place.isMoving = false
      place.goal = nil
    }
    if place.goal != nil { climb(list, place) }
    guard place.isMoving else {
      place.atTop = list.contentOffset.y <= 1 - list.adjustedContentInset.top
      return
    }
    guard place.atTop, !place.isAsked else { return }
    // After all that iOS and React Native do in this turn.
    place.isAsked = true
    Task { [weak list] in
      place.isAsked = false
      if let list, place.isMoving { rest(list) }
    }
  }

  /// iOS lays a blurred band with a hard edge over a list that scrolls under a page's bar. On the
  /// open iPhone Duo the bar's buttons stand in the strip at the right, so over the left half there
  /// is nothing to set apart, and the band only cut through its rows.
  private static func clearEdge(of list: UIScrollView) {
    guard #available(iOS 26.0, *), let page = pageOf(list)?.view else { return }
    let isLeftHalf =
      list.bounds.width < page.bounds.width * 0.6
      && list.convert(list.bounds, to: page).midX < page.bounds.midX
    // A page can have hidden it itself, for a picture that begins at the glass's edge.
    if isLeftHalf { list.topEdgeEffect.isHidden = true }
  }

  private static func settle(_ place: Place) {
    place.settles?.cancel()
    place.settles = Task {
      try? await Task.sleep(nanoseconds: settled)
      if !Task.isCancelled { place.isMoving = false }
    }
  }

  /// Brings all lists of the page to their top: the open phone has one in each half. Says whether
  /// one of them was not there yet.
  private static func goUp(_ list: UIScrollView) -> Bool {
    var gone = false
    for list in lists(in: pageOf(list)?.view ?? list) {
      guard list.contentOffset.y > 1 - list.adjustedContentInset.top else { continue }
      gone = true
      let place = known(list)
      place.goal = .infinity
      place.hasOpenedTitle = false
      climb(list, place)
    }
    return gone
  }

  /// Sends a list to the top that it has now, once for each top. When it is there, a title in a row
  /// of its own opens, and that gives one more.
  private static func climb(_ list: UIScrollView, _ place: Place) {
    let top = -list.adjustedContentInset.top
    if place.goal == top {
      guard !place.hasOpenedTitle, list.contentOffset.y <= top, let bar = barOver(list),
        bar.prefersLargeTitles
      else { return }
      place.hasOpenedTitle = true
      Task { openTitle(of: bar) }
      return
    }
    place.goal = top
    place.climb?.cancel()
    place.climb = Task {
      try? await Task.sleep(nanoseconds: climbs)
      if !Task.isCancelled { place.goal = nil }
    }
    list.setContentOffset(CGPoint(x: list.contentOffset.x, y: top), animated: true)
  }

  /// Gives a title its own row again.
  private static func openTitle(of bar: UINavigationBar) {
    UIView.animate(withDuration: 0.25) { bar.sizeToFit() }
  }

  /// The page's own lists, not the shelves in them.
  private static func lists(in view: UIView) -> [UIScrollView] {
    if let list = view as? UIScrollView { return [list] }
    return view.subviews.flatMap { lists(in: $0) }
  }

  /// Puts a list to its top. A title in a row of its own opens there first.
  private static func rest(_ list: UIScrollView) {
    UIView.performWithoutAnimation {
      if let title = barOver(list), title.prefersLargeTitles { title.sizeToFit() }
      let top = -list.adjustedContentInset.top
      if list.contentOffset.y != top { list.contentOffset.y = top }
    }
  }

  /// The bar of the page that a list is in, while that page is the one in front.
  private static func barOver(_ list: UIScrollView) -> UINavigationBar? {
    guard let page = pageOf(list), let pages = page.navigationController else { return nil }
    return pages.topViewController === page ? pages.navigationBar : nil
  }

  /// The page of a tab's stack that a list is in.
  private static func pageOf(_ list: UIScrollView) -> UIViewController? {
    var place: UIResponder? = list
    while let here = place {
      if let page = here as? UIViewController, page.navigationController != nil { return page }
      place = here.next
    }
    return nil
  }
}
