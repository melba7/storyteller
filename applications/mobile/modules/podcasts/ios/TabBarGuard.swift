// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS makes the tab bar for the size that the tabs' view has when it is put on the screen, and does
// not make it anew when the view grows afterwards. react-native-screens 4.30 puts the view there in
// another size than the window's when the app starts on an open iPhone Duo, and only then stretches
// it. So the tab bar was missing until the phone was closed and opened again. Now the view has its
// size before it is put there, as in react-native-screens 4.31. With that version this file can go.

import UIKit

@MainActor
enum TabBarGuard {
  private typealias Arrives = @convention(c) (UIView, Selector) -> Void

  /// Called once, while the app launches.
  static func install() {
    let arrives = #selector(UIView.didMoveToWindow)
    guard let tabsHost = NSClassFromString("RNSTabsHostComponentView"),
      let method = class_getInstanceMethod(tabsHost, arrives)
    else { return }

    let before = unsafeBitCast(method_getImplementation(method), to: Arrives.self)
    let sized: @convention(block) (UIView) -> Void = { host in
      if host.window != nil, let tabs = host.value(forKey: "controller") as? UIViewController,
        tabs.parent == nil
      {
        tabs.view.frame = host.bounds
      }
      before(host, arrives)
    }
    // Only in this class, also if a newer one should leave the method to UIView.
    class_replaceMethod(
      tabsHost, arrives, imp_implementationWithBlock(sized), method_getTypeEncoding(method))
  }
}
