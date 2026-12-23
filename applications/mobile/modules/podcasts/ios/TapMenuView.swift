// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// A clear button that lies over whatever a menu opens from and opens iOS's own menu, on the Books
// side too (apple-look/TapMenu.tsx).
//
// The tap that closes a menu goes no further than the menu (MenuTapGuard.swift).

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
    // As written, also for a menu that opens upwards: iOS would turn it round.
    button.preferredMenuElementOrder = .fixed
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

/// The button itself.
private final class TapMenuButton: UIButton {
  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    configurationForMenuAtLocation location: CGPoint
  ) -> UIContextMenuConfiguration? {
    UIApplication.shared.sendAction(
      #selector(UIResponder.letGoOfKeyboard(_:)), to: nil, from: self, for: nil)
    return super.contextMenuInteraction(interaction, configurationForMenuAtLocation: location)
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
