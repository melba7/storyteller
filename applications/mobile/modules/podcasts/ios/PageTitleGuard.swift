// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A page's title stands at the left of the row that the bar's buttons are in, as in Apple's own
// apps, and leaves with the page when it is scrolled. iOS calls that an inline large title.
// react-native-screens 4.30 knows only "always", which gives the title a row of its own under the
// buttons, and "never". So "always" becomes "inline" while it fills in a page's bar. On a page with
// a way back iOS puts the title into its own row again by itself.

import UIKit

@available(iOS 17.0, *)
@MainActor
enum PageTitleGuard {
  private typealias Mode = UINavigationItem.LargeTitleDisplayMode
  private typealias SetMode = @convention(c) (UINavigationItem, Selector, Mode) -> Void
  private typealias FillIn = @convention(c) (
    AnyObject, Selector, UIViewController, UIView?, Bool
  ) -> Void

  /// True while react-native-screens fills in a page's bar. iOS's own pages keep their titles.
  private static var fillsIn = false

  /// Called once, while the app launches.
  static func install() {
    let setMode = #selector(setter: UINavigationItem.largeTitleDisplayMode)
    let fillIn = NSSelectorFromString("updateViewController:withConfig:animated:")
    guard let bar = NSClassFromString("RNSScreenStackHeaderConfig"),
      let fills = class_getClassMethod(bar, fillIn),
      let sets = class_getInstanceMethod(UINavigationItem.self, setMode)
    else { return }

    let fillsBefore = unsafeBitCast(method_getImplementation(fills), to: FillIn.self)
    let marked: @convention(block) (AnyObject, UIViewController, UIView?, Bool) -> Void = {
      bar, page, config, animated in
      fillsIn = true
      defer { fillsIn = false }
      fillsBefore(bar, fillIn, page, config, animated)
    }
    method_setImplementation(fills, imp_implementationWithBlock(marked))

    let setsBefore = unsafeBitCast(method_getImplementation(sets), to: SetMode.self)
    let inline: @convention(block) (UINavigationItem, Mode) -> Void = { item, mode in
      setsBefore(item, setMode, fillsIn && mode == .always ? .inline : mode)
    }
    method_setImplementation(sets, imp_implementationWithBlock(inline))
  }
}
