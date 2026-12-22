// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// Since iOS 26 a swipe to the right anywhere on a page goes back a page. iOS's own lists keep it
// away from rows that swipe themselves. A row that React Native swipes has no such rule: the two
// run a race, and the page wins it, because it starts after fewer points. This view goes around
// such a row, and a sideways drag that starts in it is the row's. Beside the rows, and from the
// screen's left edge, a swipe still goes back.

import ExpoModulesCore
import UIKit

final class OwnSwipeView: ExpoView, UIGestureRecognizerDelegate {
  /// Only watches: going back has to wait until this one says that the drag is not sideways.
  private let sideways = UIPanGestureRecognizer()

  /// Off while the row does not swipe.
  var swipes = true {
    didSet { sideways.isEnabled = swipes }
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
    let moved = sideways.translation(in: self)
    return abs(moved.x) > abs(moved.y)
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
