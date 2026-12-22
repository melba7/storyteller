// LOFI-FORK: the Storyteller Lofi fork's podcasts module (see FORK.md).
//
// What the Home Screen widget shows, and where the app leaves it for the widget: a keychain item
// that both may read. An app group would need a step on Apple's website; a shared keychain group
// needs only the signing. This file is compiled twice, into the app's Podcasts module and into the
// widget (plugin/withContinueWidget.ts copies it there).

import Foundation
import Security

/// A book or an episode that can be played on.
struct ContinueItem: Codable, Equatable {
  var title: String
  /// The book's author, or the episode's show.
  var by: String
  /// What a tap on it opens in the app.
  var link: URL
  /// A small JPEG.
  var cover: Data?
}

struct ContinueSnapshot: Codable, Equatable {
  enum Kind: String, Codable {
    case book, episode
  }

  /// The widget's name for iOS.
  static let widgetKind = "Continue"

  var book: ContinueItem?
  var episode: ContinueItem?
  /// Which of the two played last.
  var last: Kind?

  subscript(kind: Kind) -> ContinueItem? {
    get { kind == .book ? book : episode }
    set {
      switch kind {
      case .book: book = newValue
      case .episode: episode = newValue
      }
    }
  }

  /// The kinds there is something of, the one that played last first.
  var kinds: [Kind] {
    let all: [Kind] = last == .episode ? [.episode, .book] : [.book, .episode]
    return all.filter { self[$0] != nil }
  }
}

enum ContinueStore {
  /// The Info.plist key with the shared keychain group's name. A build that is not signed for a
  /// team has none, and its widget stays empty.
  private static let groupKey = "ContinueWidgetGroup"

  private static var place: [CFString: Any] {
    var place: [CFString: Any] = [
      kSecClass: kSecClassGenericPassword,
      kSecAttrService: "continue-widget",
      kSecAttrAccount: "snapshot",
    ]
    if let group = Bundle.main.object(forInfoDictionaryKey: groupKey) as? String {
      place[kSecAttrAccessGroup] = group
    }
    return place
  }

  static func load() -> ContinueSnapshot? {
    var found: CFTypeRef?
    let asked = place.merging([kSecReturnData: true]) { $1 }
    guard SecItemCopyMatching(asked as CFDictionary, &found) == errSecSuccess,
      let data = found as? Data
    else { return nil }
    return try? PropertyListDecoder().decode(ContinueSnapshot.self, from: data)
  }

  /// Whether it was kept.
  static func save(_ snapshot: ContinueSnapshot) -> Bool {
    let encoder = PropertyListEncoder()
    encoder.outputFormat = .binary
    guard let data = try? encoder.encode(snapshot) else { return false }
    // The widget is also drawn while the phone is locked.
    let values: [CFString: Any] = [
      kSecValueData: data,
      kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let status = SecItemUpdate(place as CFDictionary, values as CFDictionary)
    guard status == errSecItemNotFound else { return status == errSecSuccess }
    return SecItemAdd(place.merging(values) { $1 } as CFDictionary, nil) == errSecSuccess
  }
}
