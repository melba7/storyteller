// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// iOS's own menu for what one holds: a row or a tile lifts off the page as it is, and its menu
// opens beside it (OwnSwipeView.swift has it, so a row needs no view more for it). A tap on what
// was lifted opens it, as a tap on the page does.

import UIKit

@MainActor
final class HoldMenu: NSObject, UIContextMenuInteractionDelegate {
  /// What is sent for a tap on the lifted row or tile.
  static let open = "open"

  var list = TapMenuList()
  /// What lies behind a row that was lifted: a row itself has no ground.
  var ground: UIColor?
  /// How far that ground goes past the row at its sides, over and under it, and its corners.
  var margin: CGFloat = 12
  var over: CGFloat = 0
  var corner: CGFloat = 20

  private weak var view: UIView?
  private let onSelect: (String) -> Void

  init(on view: UIView, onSelect: @escaping (String) -> Void) {
    self.view = view
    self.onSelect = onSelect
    super.init()
    view.addInteraction(UIContextMenuInteraction(delegate: self))
  }

  func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configurationForMenuAtLocation location: CGPoint
  ) -> UIContextMenuConfiguration? {
    guard let view, !list.json.isEmpty else { return nil }
    // The "…" of a row opens the same menu by itself.
    if view.hitTest(location, with: nil) is UIButton { return nil }
    // Once iOS has decided on the menu, letting go would also be a tap on the row for React Native.
    // iOS asks here much sooner, about 0.15 seconds after the finger came down, and until it has
    // decided a finger that goes is a tap: one that was not quick did nothing.
    if let decides = SlowTapGuard.decision(on: interaction) {
      PageSwipeGuard.endPress(with: decides)
    } else {
      PageSwipeGuard.endPress(under: view)
    }
    return UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { [weak self] _ in
      guard let self else { return nil }
      return self.list.menu(onSelect: self.onSelect)
    }
  }

  func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configuration: UIContextMenuConfiguration,
    highlightPreviewForItemWithIdentifier identifier: any NSCopying
  ) -> UITargetedPreview? {
    lifted()
  }

  func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configuration: UIContextMenuConfiguration,
    dismissalPreviewForItemWithIdentifier identifier: any NSCopying
  ) -> UITargetedPreview? {
    lifted()
  }

  func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionCommitAnimating
  ) {
    animator.addCompletion { [weak self] in self?.onSelect(Self.open) }
  }

  /// Nil for a row that has left the page meanwhile (its episode was removed from the list).
  private func lifted() -> UITargetedPreview? {
    guard let view, view.window != nil else { return nil }
    let look = UIPreviewParameters()
    look.backgroundColor = ground ?? .clear
    look.visiblePath = UIBezierPath(
      roundedRect: view.bounds.insetBy(dx: -margin, dy: -over), cornerRadius: corner)
    return UITargetedPreview(view: view, parameters: look)
  }
}
