// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The mark in the tab bar slides when another tab is chosen. iOS does that too when the tab was
// chosen before the bar came on the screen. The app opens on New, so at every start the mark stood
// on Home first and slid over. Now react-native-screens chooses the tab without an animation as
// long as its tabs are on no screen.

import UIKit

@MainActor
enum TabMarkGuard {
  private typealias Mounted = @convention(c) (UITabBarController, Selector) -> Void

  /// Called once, while the app launches.
  static func install() {
    // Here the library hands iOS the tabs and the chosen one, after each change that React makes.
    let mounted = NSSelectorFromString("reactMountingTransactionDidMount")
    guard let tabBar = NSClassFromString("RNSTabBarController"),
      let method = class_getInstanceMethod(tabBar, mounted)
    else { return }

    let before = unsafeBitCast(method_getImplementation(method), to: Mounted.self)
    let still: @convention(block) (UITabBarController) -> Void = { tabs in
      if tabs.viewIfLoaded?.window == nil {
        UIView.performWithoutAnimation { before(tabs, mounted) }
      } else {
        before(tabs, mounted)
      }
    }
    method_setImplementation(method, imp_implementationWithBlock(still))
  }
}
