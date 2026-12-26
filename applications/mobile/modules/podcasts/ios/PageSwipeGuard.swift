// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS's own buttons let go as soon as a swipe starts to move their page. React Native's buttons
// have to be told. react-native-screens does that for the ordinary way back, but nobody does for a
// page that grew out of a cover and shrinks back into it (podcasts/ZoomLink.tsx): a swipe back that
// started on an episode went back and then opened that episode.
//
// What React Native moves itself (a row that is swiped, or dragged by its handle) is the gesture
// library's part. It ends the press from the root of the pages, and looks for that root only when
// one of its gestures comes to life: twice, and in vain while the page is not on the screen yet.
// The rows of Up Next come with their page, so a swipe there also opened the episode, until some
// other row had led the library to the root. In the sheets it never finds one. The guard ends the
// press under every one of its drags, in the moment the drag begins.
//
// A page that grew out of a cover has a swipe back of its own, and the stack it lies in has one for
// its left edge. iOS lets only one of them begin, but react-native-screens answers for the stack
// and says yes to every touch. Both took the same finger at the same moment, and now and then the
// one called off what the other had begun: the page stayed. The stack's waits now until the page's
// own has failed.

import UIKit

@MainActor
final class PageSwipeGuard: NSObject {
  private static let shared = PageSwipeGuard()

  private typealias Change = @convention(c) (UIGestureRecognizer, Selector, Int) -> Void

  /// Called once, while the app launches. A gesture tells its targets that it began a little later,
  /// and while the app was busy the finger was up by then: the swipe was a tap as well. So the
  /// library's drags are asked where they change.
  static func install() {
    let change = NSSelectorFromString("setState:")
    guard let drag = NSClassFromString("RNBetterPanGestureRecognizer"),
      let method = class_getInstanceMethod(drag, change)
    else { return }
    let before = unsafeBitCast(method_getImplementation(method), to: Change.self)
    let guarded: @convention(block) (UIGestureRecognizer, Int) -> Void = { drag, state in
      before(drag, change, state)
      if state == UIGestureRecognizer.State.began.rawValue { endPress(under: drag.view) }
    }
    let implementation = imp_implementationWithBlock(guarded)
    // The library's class only inherits the method, so it gets its own and no other gesture changes.
    if !class_addMethod(drag, change, implementation, method_getTypeEncoding(method)) {
      method_setImplementation(method, implementation)
    }
  }

  /// Called for every touch, with the view under the finger.
  static func watch(around view: UIView) {
    // iOS takes no notice of a target that a gesture already has.
    for swipe in swipes(around: view) {
      swipe.addTarget(shared, action: #selector(changed))
    }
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
