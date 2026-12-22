// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS lets the tap that closes a menu through to what is under the finger. Its own lists and
// buttons take no notice of that tap, but React Native acts on every touch it gets: the tap also
// opened the book under it, or hid the reader's bars. While a menu is open, the app's window keeps
// every touch beside the menu from what is under it. The menu still closes, because iOS sees to
// that with a recognizer on the window itself.

import UIKit

@MainActor
enum MenuTapGuard {
  private typealias HitTest = @convention(c) (UIWindow, Selector, CGPoint, UIEvent?) -> UIView?

  /// The menu whose closing tap was taken, and when.
  private static weak var closing: UIView?
  private static var closingSince: TimeInterval = 0

  /// Called once, while the app launches.
  static func install() {
    let selector = #selector(UIView.hitTest(_:with:))
    guard let method = class_getInstanceMethod(UIWindow.self, selector) else { return }
    let before = unsafeBitCast(method_getImplementation(method), to: HitTest.self)
    let guarded: @convention(block) (UIWindow, CGPoint, UIEvent?) -> UIView? = {
      window, point, event in
      let view = touched(before(window, selector, point, event), in: window)
      if let view { PageSwipeGuard.watch(around: view) }
      return view
    }
    let implementation = imp_implementationWithBlock(guarded)
    // Where the window only inherits the method it gets its own, so no other view changes.
    if !class_addMethod(UIWindow.self, selector, implementation, method_getTypeEncoding(method)) {
      method_setImplementation(method, implementation)
    }
  }

  /// The view that gets the touch: the one under the finger, or, beside an open menu, only the
  /// screen as a whole.
  private static func touched(_ view: UIView?, in window: UIWindow) -> UIView? {
    guard let view, view !== window, let menu = openMenu(in: window),
      !view.isDescendant(of: menu)
    else { return view }
    // A menu that is still there a second after its closing tap is not waited for, so it can
    // never lock the app.
    let now = ProcessInfo.processInfo.systemUptime
    if menu !== closing {
      closing = menu
      closingSince = now
    } else if now - closingSince > 1 {
      return view
    }
    var screen = view
    while let parent = screen.superview, parent !== window { screen = parent }
    return screen
  }

  /// iOS puts an open menu straight into the window. A menu that closes takes no touches any more,
  /// but it stays there for another second or two, and a tap in that time means what is under it.
  private static func openMenu(in window: UIWindow) -> UIView? {
    window.subviews.last {
      $0.isUserInteractionEnabled && NSStringFromClass(type(of: $0)).contains("ContextMenu")
    }
  }
}
