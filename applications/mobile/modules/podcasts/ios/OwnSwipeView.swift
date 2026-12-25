// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Since iOS 26 a swipe to the right anywhere on a page goes back a page. iOS's own lists keep it
// away from rows that swipe themselves. A row that React Native swipes has no such rule: the two
// run a race, and the page wins it, because it starts after fewer points. This view goes around
// such a row, and a sideways drag that starts in it is the row's. Beside the rows, and from the
// screen's left edge, a swipe still goes back.
//
// It also opens the row's menu when the row is held (HoldMenu.swift), and stands around a tile that
// has only that.

import ExpoModulesCore
import UIKit

final class OwnSwipeView: ExpoView, UIGestureRecognizerDelegate {
  /// Only watches: going back has to wait until this one says that the drag is not sideways.
  private let sideways = UIPanGestureRecognizer()

  /// Where the finger came down, in the window.
  private var start = CGPoint.zero

  /// Off while the row does not swipe.
  var swipes = true {
    didSet { sideways.isEnabled = swipes }
  }

  /// The entry that was chosen in the held menu.
  let onHold = EventDispatcher()

  /// The menu that opens on holding. Made for the first entries, so a row without a menu has none.
  private(set) lazy var hold = HoldMenu(on: self) { [weak self] id in
    self?.onHold(["id": id])
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    sideways.delegate = self
    sideways.cancelsTouchesInView = false
    sideways.delaysTouchesEnded = false
    addGestureRecognizer(sideways)
  }

  override func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
    guard recognizer === sideways else { return super.gestureRecognizerShouldBegin(recognizer) }
    // Not by the recognizer's own translation. That leaves out the first ten points, so it can
    // still be nothing here, and then the page went back.
    let now = sideways.location(in: nil)
    return abs(now.x - start.x) > abs(now.y - start.y)
  }

  func gestureRecognizer(
    _ recognizer: UIGestureRecognizer,
    shouldReceive touch: UITouch
  ) -> Bool {
    if recognizer.numberOfTouches == 0 { start = touch.location(in: nil) }
    return true
  }

  func gestureRecognizer(
    _ recognizer: UIGestureRecognizer,
    shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
  ) -> Bool {
    !movesPage(other)
  }

  func gestureRecognizer(
    _ recognizer: UIGestureRecognizer,
    shouldBeRequiredToFailBy other: UIGestureRecognizer
  ) -> Bool {
    movesPage(other)
  }

  private func movesPage(_ other: UIGestureRecognizer) -> Bool {
    PageSwipeGuard.swipes(around: self).contains { $0 === other }
  }
}
