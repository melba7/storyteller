// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Each tab has a first page for Books and one for Podcasts (apple-look/tabRoots.ts), and the switch
// changes them in all four tabs at once. A tab that is not on the screen gets its new first page
// when it is shown the next time, and react-native-screens asks iOS for a moving change then, while
// the tab itself is still coming. On a phone that was turned meanwhile iOS never ended that change:
// the bar kept a Back button for the page that was gone. So a page that comes from nowhere to be
// the only one of its stack is there at once.

import UIKit

@MainActor
enum FirstPageGuard {
  private typealias SetPages = @convention(c) (
    UINavigationController, Selector, NSArray, Bool
  ) -> Void

  /// Called once, while the app launches.
  static func install() {
    let setPages = #selector(UINavigationController.setViewControllers(_:animated:))
    guard let method = class_getInstanceMethod(UINavigationController.self, setPages) else { return }
    let before = unsafeBitCast(method_getImplementation(method), to: SetPages.self)
    let atOnce: @convention(block) (UINavigationController, NSArray, Bool) -> Void = {
      stack, pages, animated in
      let isNewFirstPage =
        pages.count == 1
        && !stack.viewControllers.contains { $0 === pages.firstObject as AnyObject }
      before(stack, setPages, pages, animated && !isNewFirstPage)
    }
    method_setImplementation(method, imp_implementationWithBlock(atOnce))
  }
}
