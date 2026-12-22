// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS lets the tap that closes a menu through to what is under the finger. Its own lists and
// buttons take no notice of that tap, but React Native acts on every touch it gets: the tap also
// opened the book under it, or hid the reader's bars. While a menu is open, the app's window keeps
// every touch beside the menu from what is under it.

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
      touched(before(window, selector, point, event), in: window)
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
    describe(view, in: window)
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

  /// iOS puts an open menu straight into the window.
  private static func openMenu(in window: UIWindow) -> UIView? {
    window.subviews.last { NSStringFromClass(type(of: $0)).contains("ContextMenu") }
  }

  // TEMPORARY, to see what iOS does.
  private static func describe(_ view: UIView?, in window: UIWindow) {
    var chain: [String] = []
    var next = view
    while let here = next {
      let recognizers = (here.gestureRecognizers ?? []).map { NSStringFromClass(type(of: $0)) }
      chain.append(NSStringFromClass(type(of: here)) + (recognizers.isEmpty ? "" : "\(recognizers)"))
      next = here.superview
    }
    let children = window.subviews.map {
      "\(NSStringFromClass(type(of: $0)))(\($0.subviews.count) \(Int($0.frame.width))x\(Int($0.frame.height)) \($0.isUserInteractionEnabled))"
    }
    NSLog("%@", "MENUTAP window=\(NSStringFromClass(type(of: window))) children=\(children)")
    for part in chain { NSLog("%@", "MENUTAP   \(part)") }
  }
}
