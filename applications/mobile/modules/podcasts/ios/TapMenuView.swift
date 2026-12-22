// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A clear button that lies over whatever a menu opens from and opens iOS's own menu, on the Books
// side too (apple-look/TapMenu.tsx).
//
// SwiftUI's menu lets the tap that closes it through to what is under the finger. In the reader
// that tap hid the bars or turned the page. Here a clear shield under the menu takes it.

import ExpoModulesCore
import UIKit

/// One entry of a menu, as tapMenuEntries.ts writes it.
struct TapMenuEntry: Decodable {
  /// How the entries inside an entry are drawn: behind it, in place with a line around them, or
  /// in place as a row of small buttons.
  enum Drawn: String, Decodable { case menu, section, row }

  let id: String
  let title: String
  /// The name of an SF Symbol.
  let icon: String?
  /// Whether the entry is ticked.
  let on: Bool?
  let destructive: Bool?
  let disabled: Bool?
  let entries: [TapMenuEntry]?
  let drawn: Drawn?
}

final class TapMenuView: ExpoView {
  let onSelect = EventDispatcher()
  private let button = TapMenuButton(frame: .zero)
  private var entries: [TapMenuEntry] = []
  private var tint: UIColor?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    button.showsMenuAsPrimaryAction = true
    addSubview(button)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    button.frame = bounds
  }

  /// The entries as JSON, a list of TapMenuEntry.
  func setEntries(_ json: String) {
    entries = (try? JSONDecoder().decode([TapMenuEntry].self, from: Data(json.utf8))) ?? []
    rebuild()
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
    tint = color
    rebuild()
  }

  private func rebuild() {
    button.menu = UIMenu(children: entries.map(element))
  }

  private func element(_ entry: TapMenuEntry) -> UIMenuElement {
    var image = entry.icon.flatMap { UIImage(systemName: $0) }
    if let tint, entry.destructive != true {
      image = image?.withTintColor(tint, renderingMode: .alwaysOriginal)
    }
    if let inside = entry.entries {
      let menu = UIMenu(
        title: entry.title, image: image,
        options: (entry.drawn ?? .menu) == .menu ? [] : .displayInline,
        children: inside.map(element))
      if entry.drawn == .row { menu.preferredElementSize = .medium }
      return menu
    }
    var attributes: UIMenuElement.Attributes = []
    if entry.destructive == true { attributes.insert(.destructive) }
    if entry.disabled == true { attributes.insert(.disabled) }
    let id = entry.id
    return UIAction(
      title: entry.title, image: image, attributes: attributes,
      state: entry.on == true ? .on : .off
    ) { [weak self] _ in
      self?.onSelect(["id": id])
    }
  }
}

/// The button itself. It raises the shield when its menu opens and lowers it when it has closed.
private final class TapMenuButton: UIButton {
  private weak var shield: TapMenuShield?

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configurationForMenuAtLocation location: CGPoint
  ) -> UIContextMenuConfiguration? {
    UIApplication.shared.sendAction(
      #selector(UIResponder.letGoOfKeyboard(_:)), to: nil, from: self, for: nil)
    return super.contextMenuInteraction(interaction, configurationForMenuAtLocation: location)
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willDisplayMenuFor configuration: UIContextMenuConfiguration,
    animator: (any UIContextMenuInteractionAnimating)?
  ) {
    super.contextMenuInteraction(interaction, willDisplayMenuFor: configuration, animator: animator)
    raiseShield()
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willEndFor configuration: UIContextMenuConfiguration,
    animator: (any UIContextMenuInteractionAnimating)?
  ) {
    super.contextMenuInteraction(interaction, willEndFor: configuration, animator: animator)
    // iOS may tell this while it still looks for what the finger is on, so the shield stays
    // until the menu is gone.
    let closed = shield
    DispatchQueue.main.asyncAfter(deadline: .now() + TapMenuShield.closing) {
      closed?.removeFromSuperview()
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil { shield?.removeFromSuperview() }
  }

  /// Over everything on the screen the button is on, and under the menu, which iOS puts straight
  /// into the window.
  private func raiseShield() {
    guard shield == nil, let window else { return }
    var screen: UIView = self
    while let parent = screen.superview, parent !== window { screen = parent }
    let cover = TapMenuShield(frame: screen.bounds)
    cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    screen.addSubview(cover)
    shield = cover
  }
}

/// Clear, and takes every touch. One finished touch also takes the shield away, so it can never
/// stay behind.
private final class TapMenuShield: UIView {
  /// How long a menu takes to close, in seconds.
  static let closing = 0.35

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
    removeFromSuperview()
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
    removeFromSuperview()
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
