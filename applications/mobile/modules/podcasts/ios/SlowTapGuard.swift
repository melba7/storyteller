// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A cover that opens a page and has a menu of its own is expo-router's `Link.Menu`. The link takes
// the press away from React Native as soon as iOS gets ready for the menu, about a tenth of a
// second after the finger comes down. So a tap that was not quick did nothing. iOS's own lists take
// it as a tap until the menu is sure to come, and so do the covers now: while iOS gets ready the
// link only finds a stand-in for React Native's touches, and the press ends when iOS has decided.

import UIKit

@MainActor
enum SlowTapGuard {
  private typealias GetReady = @convention(c) (
    UIView, Selector, UIContextMenuInteraction, CGPoint
  ) -> UIContextMenuConfiguration?

  /// The gesture that comes when iOS has decided on the menu. The menu can take half a second more
  /// to show, and a finger that goes in between must not open the page behind it. The app's own held
  /// menus wait for it as well (HoldMenu.swift).
  static func decision(on menu: UIContextMenuInteraction) -> UIGestureRecognizer? {
    menu.view?.gestureRecognizers?.first { $0.name == "com.apple.UIKit.clickPresentationExclusion" }
  }

  /// The link looks for React Native's touches from its own view upwards, and this comes first.
  private static let standIn =
    (NSClassFromString("RCTSurfaceTouchHandler") as? NSObject.Type)?.init() as? UIGestureRecognizer

  /// Called once, while the app launches.
  static func install() {
    let ready = #selector(
      UIContextMenuInteractionDelegate.contextMenuInteraction(_:configurationForMenuAtLocation:))
    guard let link = NSClassFromString("ExpoRouter.NativeLinkPreviewView"),
      let getsReady = class_getInstanceMethod(link, ready), let standIn
    else { return }

    let before = unsafeBitCast(method_getImplementation(getsReady), to: GetReady.self)
    let quietly:
      @convention(block) (
        UIView, UIContextMenuInteraction, CGPoint
      ) -> UIContextMenuConfiguration? = { view, menu, point in
        // Without that gesture the link goes on as before.
        guard let decides = decision(on: menu) else { return before(view, ready, menu, point) }
        PageSwipeGuard.endPress(with: decides)
        view.addGestureRecognizer(standIn)
        defer { view.removeGestureRecognizer(standIn) }
        return before(view, ready, menu, point)
      }
    method_setImplementation(getsReady, imp_implementationWithBlock(quietly))
  }
}
