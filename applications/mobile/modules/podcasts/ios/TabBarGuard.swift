// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The tab bar is there whatever size the tabs come onto the screen in. iOS makes it for the size that
// the tabs' view has at that moment, and does not make it anew when only the view changes afterwards.
// Three things went wrong on an iPhone Duo, and each time until the phone was closed or turned again.
// The first two times the bar was missing:
//
// 1. The app starts on the open phone. react-native-screens 4.30 puts the view there in another size
//    than the window's and only then stretches it. Now it has its size first, as in 4.31. With that
//    version this part can go.
// 2. The phone is opened, closed or turned while a page like the reader covers the tabs, which are
//    off the screen then. iOS tells them the new size, but their view keeps the old one until it comes
//    back. Now it gets the new one before iOS tells them.
// 3. The phone is opened or closed while iOS is busy, for example with a menu that is still opening.
//    Now and then it lays the tabs out for the new size before the bar has left its place at the side.
//    The bar was as large as the screen then, with its buttons at the very edge, and the page kept a
//    whole screen free at its end. The same layout once more puts it right.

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
    sizeOfTheWindow()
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

  private static func sizeOfTheWindow() {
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
      guard let tabs = tabs as? UITabBarController,
        let moves = coordinator as? UIViewControllerTransitionCoordinator
      else { return }
      moves.animate(
        alongsideTransition: { _ in putRight(tabs) },
        completion: { _ in
          putRight(tabs)
          // iOS may have moved the bar only now.
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { putRight(tabs) }
        })
    }
    class_replaceMethod(
      tabBars, grows, imp_implementationWithBlock(sized), method_getTypeEncoding(method))
  }

  /// No bar is as large as the screen.
  private static func putRight(_ tabs: UITabBarController) {
    guard let view = tabs.viewIfLoaded, tabs.tabBar.frame.size == view.bounds.size else { return }
    tabs.tabBar.setNeedsLayout()
    view.setNeedsLayout()
    view.layoutIfNeeded()
  }
}
