// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A clear button that lies over whatever a menu opens from and opens iOS's own menu, on the Books
// side too (apple-look/TapMenu.tsx).
//
// The tap that closes a menu goes no further than the menu (MenuTapGuard.swift).

import ExpoModulesCore
import UIKit

final class TapMenuView: ExpoView {
  let onSelect = EventDispatcher()
  private let button = TapMenuButton(frame: .zero)
  private var list = TapMenuList()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    button.showsMenuAsPrimaryAction = true
    // As written, also for a menu that opens upwards: iOS would turn it round.
    button.preferredMenuElementOrder = .fixed
    button.makeMenu = { [weak self] in
      self?.list.menu { [weak self] id in self?.onSelect(["id": id]) }
    }
    addSubview(button)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    button.frame = bounds
  }

  /// The entries as JSON, a list of TapMenuEntry.
  func setEntries(_ json: String) {
    list.json = json
    button.changed()
  }

  /// What VoiceOver says for the button.
  func setLabel(_ label: String?) {
    button.accessibilityLabel = label
  }

  func setDisabled(_ disabled: Bool) {
    button.isEnabled = !disabled
  }

  /// A colour for the entries' symbols, or nil for the system's.
  func setTint(_ color: UIColor?) {
    list.tint = color
    button.changed()
  }
}

/// The button itself. Its menu is made when it opens, and again when it changes while it is open.
private final class TapMenuButton: UIButton {
  var makeMenu: () -> UIMenu? = { nil }
  private var isOpen = false

  override init(frame: CGRect) {
    super.init(frame: frame)
    // An empty one, so that iOS knows that the button has a menu.
    menu = UIMenu()
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("not used")
  }

  func changed() {
    if isOpen { menu = makeMenu() }
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configurationForMenuAtLocation location: CGPoint
  ) -> UIContextMenuConfiguration? {
    UIApplication.shared.sendAction(
      #selector(UIResponder.letGoOfKeyboard(_:)), to: nil, from: self, for: nil)
    menu = makeMenu()
    return super.contextMenuInteraction(interaction, configurationForMenuAtLocation: location)
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willDisplayMenuFor configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionAnimating?
  ) {
    isOpen = true
    super.contextMenuInteraction(
      interaction, willDisplayMenuFor: configuration, animator: animator)
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willEndFor configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionAnimating?
  ) {
    isOpen = false
    super.contextMenuInteraction(interaction, willEndFor: configuration, animator: animator)
  }
}

extension UIResponder {
  /// Sent to no one by name, so it reaches whoever holds the keyboard. The reader's page holds it
  /// for the keys of a real keyboard, and iOS slid its own keyboard up under an open menu for it.
  /// A text that is being typed in keeps it.
  @objc fileprivate func letGoOfKeyboard(_ sender: Any?) {
    if !(self is UITextInput) { resignFirstResponder() }
  }
}
