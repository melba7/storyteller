// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Beside an iPhone Duo's strip of buttons iOS leaves no margin for a search field that has a row
// under the title: it ran on to the strip, 20 points past the tiles and rows under it. In Apple's
// Podcasts it ends where they end. The field goes by the margins of the bar that it is in, so the
// bar gets the margin of its other side there as well.
//
// On the open iPhone Duo the X beside the field ends the search without a word to
// react-native-screens 4.30, which listens only to the field's Cancel: the field was empty and the
// page went on showing what it had found. So the page is told here that nothing is typed any more.

import UIKit

@MainActor
enum SearchFieldGuard {
  private typealias LaysOut = @convention(c) (UIView, Selector) -> Void
  /// iOS only borrows it.
  private static let end = SearchEnd()

  /// Called once, while the app launches.
  static func install() {
    let laysOut = #selector(UIView.layoutSubviews)
    guard let bar = NSClassFromString("RNSNavigationBar"),
      let method = class_getInstanceMethod(bar, laysOut)
    else { return }

    let before = unsafeBitCast(method_getImplementation(method), to: LaysOut.self)
    let even: @convention(block) (UIView) -> Void = { view in
      if let bar = view as? UINavigationBar, let search = bar.topItem?.searchController {
        evenMargins(of: bar)
        if search.delegate == nil { search.delegate = end }
      }
      before(view, laysOut)
    }
    // Only in this class, also if a newer one should leave the method to UIKit's.
    class_replaceMethod(
      bar, laysOut, imp_implementationWithBlock(even), method_getTypeEncoding(method))
  }

  private static func evenMargins(of bar: UINavigationBar) {
    // iOS counts in what the strip or the camera takes when it is asked, but not when it is told.
    let safe = bar.safeAreaInsets
    let all = bar.layoutMargins
    let left = all.left - safe.left
    let right = all.right - safe.right
    guard left != right else { return }
    let side = max(left, right)
    bar.layoutMargins = UIEdgeInsets(
      top: all.top - safe.top, left: side, bottom: all.bottom - safe.bottom, right: side)
  }
}

private final class SearchEnd: NSObject, UISearchControllerDelegate {
  func didDismissSearchController(_ search: UISearchController) {
    let bar = search.searchBar
    guard bar.text?.isEmpty ?? true else { return }
    bar.delegate?.searchBar?(bar, textDidChange: "")
  }
}
