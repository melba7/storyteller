// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// The entries of the app's own menus and how iOS draws them, for a menu that a tap opens
// (TapMenuView.swift) and for one that opens on holding (HoldMenu.swift).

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

/// A menu that is made only when it opens: a long list has two of them on every row.
struct TapMenuList {
  /// The entries as JSON, a list of TapMenuEntry.
  var json = ""
  /// A colour for the entries' symbols, or nil for the system's.
  var tint: UIColor?

  @MainActor
  func menu(onSelect: @escaping (String) -> Void) -> UIMenu {
    let entries = try? JSONDecoder().decode([TapMenuEntry].self, from: Data(json.utf8))
    return UIMenu(children: (entries ?? []).map { element($0, onSelect) })
  }

  @MainActor
  private func element(
    _ entry: TapMenuEntry, _ onSelect: @escaping (String) -> Void
  ) -> UIMenuElement {
    var image = entry.icon.flatMap { UIImage(systemName: $0) }
    if let tint, entry.destructive != true {
      image = image?.withTintColor(tint, renderingMode: .alwaysOriginal)
    }
    if let inside = entry.entries {
      let menu = UIMenu(
        title: entry.title, image: image,
        options: (entry.drawn ?? .menu) == .menu ? [] : .displayInline,
        children: inside.map { element($0, onSelect) })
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
    ) { _ in onSelect(id) }
  }
}
