// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A page that stands at its top still stands there after the phone was folded, opened or turned.
// iOS gives the page another bar then, and React Native lays the page out a moment later, so the
// page kept a few points of the old bar's height: its title had become the small one or was gone,
// and a light band lay across the top. Now a page that stood at its top goes back there until both
// are done. One that Mo has scrolled, or has a finger on, is left alone.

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
  }

  private static var key: UInt8 = 0
  /// So long after the last change of its size a page counts as settled.
  private static let settled: UInt64 = 700_000_000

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
    place.list = list.bounds.size
    // The finger has the last word.
    if list.isTracking { place.isMoving = false }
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

  private static func settle(_ place: Place) {
    place.settles?.cancel()
    place.settles = Task {
      try? await Task.sleep(nanoseconds: settled)
      if !Task.isCancelled { place.isMoving = false }
    }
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
    var place: UIResponder? = list
    while let here = place {
      if let page = here as? UIViewController, let pages = page.navigationController {
        return pages.topViewController === page ? pages.navigationBar : nil
      }
      place = here.next
    }
    return nil
  }
}
