// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS's own buttons let go as soon as a swipe starts to move their page. React Native's buttons
// have to be told. react-native-screens does that for the ordinary way back, but nobody does for a
// page that grew out of a cover and shrinks back into it (podcasts/ZoomLink.tsx): a swipe back that
// started on an episode went back and then opened that episode.
//
// Such a page has a swipe back of its own, and the stack it lies in has one for its left edge. iOS
// lets only one of them begin, but react-native-screens answers for the stack and says yes to every
// touch. Both took the same finger at the same moment, and now and then the one called off what the
// other had begun: the page stayed. The stack's waits now until the page's own has failed.

import UIKit

@MainActor
final class PageSwipeGuard: NSObject {
  private static let shared = PageSwipeGuard()

  /// Called for every touch, with the view under the finger.
  static func watch(around view: UIView) {
    // iOS takes no notice of a target that a gesture already has.
    for swipe in swipes(around: view) { swipe.addTarget(shared, action: #selector(changed)) }
    leaveOneWayBack(around: view)
  }

  /// The pages' own swipes that their stacks already wait for.
  private static let first = NSHashTable<UIGestureRecognizer>.weakObjects()

  /// Lets the stacks of pages around a view wait for the swipe that the page in front has itself.
  private static func leaveOneWayBack(around view: UIView) {
    var place: UIResponder? = view
    while let here = place {
      if let stack = here as? UINavigationController,
        let edge = stack.interactivePopGestureRecognizer,
        let page = stack.topViewController?.viewIfLoaded
      {
        for own in page.gestureRecognizers ?? []
        where NSStringFromClass(type(of: own)).contains("ContentSwipeDismiss")
          && !first.contains(own)
        {
          first.add(own)
          edge.require(toFail: own)
        }
      }
      place = here.next
    }
  }

  /// The gestures that move one of the pages around a view. iOS keeps them on the page itself, or
  /// on its stack of pages.
  static func swipes(around view: UIView) -> [UIGestureRecognizer] {
    var found: [UIGestureRecognizer] = []
    var place: UIResponder? = view
    while let here = place {
      if let page = (here as? UIViewController)?.viewIfLoaded {
        found += (page.gestureRecognizers ?? []).filter { $0 is UIPanGestureRecognizer }
      }
      place = here.next
    }
    return found
  }

  /// Ends the press under a gesture that is over as soon as it is there.
  static func endPress(with gesture: UIGestureRecognizer) {
    gesture.addTarget(shared, action: #selector(came))
  }

  /// Ends the press that React Native holds in a view.
  static func endPress(under view: UIView?) {
    var place = view
    while let view = place {
      for touches in view.gestureRecognizers ?? []
      where NSStringFromClass(type(of: touches)) == "RCTSurfaceTouchHandler" {
        // Switched off, it cancels the press that it holds.
        touches.isEnabled = false
        touches.isEnabled = true
      }
      place = view.superview
    }
  }

  @objc private func changed(_ swipe: UIGestureRecognizer) {
    guard swipe.state == .began else { return }
    Self.endPress(under: swipe.view)
  }

  @objc private func came(_ gesture: UIGestureRecognizer) {
    Self.endPress(under: gesture.view)
  }
}
