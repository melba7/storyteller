// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A cover that opens a page and has a menu of its own is expo-router's `Link.Menu`. The link takes
// the press away from React Native as soon as iOS gets ready for the menu, about a tenth of a
// second after the finger comes down. So a tap that was not quick did nothing. iOS's own lists take
// it as a tap until the menu shows, and so do the covers now: while iOS gets ready the link only
// finds a stand-in for React Native's touches, and the press ends when the menu shows.

import UIKit

@MainActor
enum SlowTapGuard {
  private typealias GetReady = @convention(c) (
    UIView, Selector, UIContextMenuInteraction, CGPoint
  ) -> UIContextMenuConfiguration?
  private typealias Show = @convention(c) (
    UIView, Selector, UIContextMenuInteraction, UIContextMenuConfiguration, AnyObject?
  ) -> Void

  /// The link looks for React Native's touches from its own view upwards, and this comes first.
  private static let standIn =
    (NSClassFromString("RCTSurfaceTouchHandler") as? NSObject.Type)?.init() as? UIGestureRecognizer

  /// Called once, while the app launches.
  static func install() {
    let ready = #selector(
      UIContextMenuInteractionDelegate.contextMenuInteraction(_:configurationForMenuAtLocation:))
    let show = #selector(
      UIContextMenuInteractionDelegate.contextMenuInteraction(_:willDisplayMenuFor:animator:))
    guard let link = NSClassFromString("ExpoRouter.NativeLinkPreviewView"),
      let getsReady = class_getInstanceMethod(link, ready),
      let shows = class_getInstanceMethod(link, show), let standIn
    else { return }

    let readyBefore = unsafeBitCast(method_getImplementation(getsReady), to: GetReady.self)
    let quietly:
      @convention(block) (
        UIView, UIContextMenuInteraction, CGPoint
      ) -> UIContextMenuConfiguration? = { view, menu, point in
        view.addGestureRecognizer(standIn)
        defer { view.removeGestureRecognizer(standIn) }
        return readyBefore(view, ready, menu, point)
      }
    method_setImplementation(getsReady, imp_implementationWithBlock(quietly))

    let showBefore = unsafeBitCast(method_getImplementation(shows), to: Show.self)
    let ending:
      @convention(block) (
        UIView, UIContextMenuInteraction, UIContextMenuConfiguration, AnyObject?
      ) -> Void = { view, menu, configuration, animator in
        PageSwipeGuard.endPress(under: view)
        showBefore(view, show, menu, configuration, animator)
      }
    method_setImplementation(shows, imp_implementationWithBlock(ending))
  }
}
