// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The tab bar is there whatever size the tabs come onto the screen in. iOS makes it for the size that
// the tabs' view has at that moment, and does not make it anew when only the view changes afterwards.
// Two things went wrong on an iPhone Duo, and both times the bar was missing until the phone was
// closed or turned again:
//
// 1. The app starts on the open phone. react-native-screens 4.30 puts the view there in another size
//    than the window's and only then stretches it. Now it has its size first, as in 4.31. With that
//    version this part can go.
// 2. The phone is opened, closed or turned while a page like the reader covers the tabs, which are
//    off the screen then. iOS tells them the new size, but their view keeps the old one until it comes
//    back. Now it gets the new one before iOS tells them.

import UIKit

@MainActor
enum TabBarGuard {
  private typealias Arrives = @convention(c) (UIView, Selector) -> Void
  private typealias Grows = @convention(c) (
    UIViewController, Selector, CGSize, AnyObject
  ) -> Void

  /// Called once, while the app launches.
  static func install() {
    sizeAtTheStart()
    sizeWhileCovered()
  }

  private static func sizeAtTheStart() {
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

  private static func sizeWhileCovered() {
    let grows = #selector(UIViewController.viewWillTransition(to:with:))
    guard let tabBars = NSClassFromString("RNSTabBarController"),
      let method = class_getInstanceMethod(tabBars, grows)
    else { return }

    let before = unsafeBitCast(method_getImplementation(method), to: Grows.self)
    let sized: @convention(block) (UIViewController, CGSize, AnyObject) -> Void = {
      tabs, size, coordinator in
      // The tabs fill the window, so React gives the host this size too, once it is back.
      if let view = tabs.viewIfLoaded, view.window == nil, let host = view.superview {
        host.frame = CGRect(origin: .zero, size: size)
        host.layoutIfNeeded()
      }
      before(tabs, grows, size, coordinator)
    }
    class_replaceMethod(
      tabBars, grows, imp_implementationWithBlock(sized), method_getTypeEncoding(method))
  }
}
