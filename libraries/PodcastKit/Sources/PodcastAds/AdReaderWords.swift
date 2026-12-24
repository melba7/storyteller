// LOFI-FORK: cuts text into the word pieces the ad reader knows (see FORK.md and AdReader.swift).
// Foundation only.
import Foundation

/// The word pieces of the ad reader. The rules are those of the text model it was made from (BERT's,
/// with small letters only), and the Mac's trainer cuts its text by the same ones: the letters become
/// small and lose their accents, a sign is a word of its own, and a word that is not in the list is
/// cut into the longest pieces that are ("##" marks a piece inside a word).
struct AdReaderWords: Sendable {
  /// The fixed pieces: an unknown word, the start of a window and the closing mark of a line.
  let unknown: Int32
  let opening: Int32
  let closing: Int32
  private let numbers: [String: Int32]
  private let longest: Int
  /// A word of more letters than this is unknown.
  static let longestWord = 100

  /// `list` holds the pieces in the order of their numbers. Nil when a fixed one is not in it.
  init?(list: [Substring]) {
    var table: [String: Int32] = [:]
    table.reserveCapacity(list.count)
    var longest = 1
    for (number, piece) in list.enumerated() where !piece.isEmpty {
      table[String(piece)] = Int32(number)
      longest = max(longest, piece.unicodeScalars.count)
    }
    guard let unknown = table["[UNK]"], let opening = table["[CLS]"], let closing = table["[SEP]"]
    else { return nil }
    self.unknown = unknown
    self.opening = opening
    self.closing = closing
    self.longest = longest
    numbers = table
  }

  /// The numbers of the pieces of `text`, in order.
  func pieces(of text: String) -> [Int32] {
    var result: [Int32] = []
    for word in Self.split(text) { append(word, to: &result) }
    return result
  }

  /// The words and signs of a text, in small letters without accents.
  static func split(_ text: String) -> [[Unicode.Scalar]] {
    let plain = text.utf8.allSatisfy { $0 < 128 }
    let source = plain ? text : text.decomposedStringWithCanonicalMapping
    var words: [[Unicode.Scalar]] = []
    var current: [Unicode.Scalar] = []
    func finish() {
      if !current.isEmpty { words.append(current) }
      current.removeAll(keepingCapacity: true)
    }
    for scalar in source.unicodeScalars {
      switch scalar.value {
      case 9, 10, 13, 32: finish()
      case 0..<32, 127: break
      case 65...90: current.append(Unicode.Scalar(UInt8(scalar.value + 32)))
      case 48...57, 97...122: current.append(scalar)
      case 33..<127:
        finish()
        words.append([scalar])
      default:
        let sort = scalar.properties.generalCategory
        if scalar.properties.isWhitespace {
          finish()
        } else if sort == .nonspacingMark || scalar.value == 0xFFFD || isNothing(sort) {
          continue
        } else if isSign(sort) || isChinese(scalar.value) {
          finish()
          words.append([scalar])
        } else {
          current.append(contentsOf: scalar.properties.lowercaseMapping.unicodeScalars)
        }
      }
    }
    finish()
    return words
  }

  private static func isNothing(_ sort: Unicode.GeneralCategory) -> Bool {
    sort == .control || sort == .format || sort == .unassigned || sort == .privateUse
  }

  private static func isSign(_ sort: Unicode.GeneralCategory) -> Bool {
    switch sort {
    case .connectorPunctuation, .dashPunctuation, .openPunctuation, .closePunctuation,
      .initialPunctuation, .finalPunctuation, .otherPunctuation:
      return true
    default: return false
    }
  }

  private static func isChinese(_ value: UInt32) -> Bool {
    switch value {
    case 0x4E00...0x9FFF, 0x3400...0x4DBF, 0x20000...0x2A6DF, 0x2A700...0x2CEAF, 0xF900...0xFAFF,
      0x2F800...0x2FA1F:
      return true
    default: return false
    }
  }

  /// The longest known piece from the front, then the longest from there, and so on. A word with a
  /// part that no piece fits is unknown as a whole.
  private func append(_ word: [Unicode.Scalar], to result: inout [Int32]) {
    guard word.count <= Self.longestWord else {
      result.append(unknown)
      return
    }
    var found: [Int32] = []
    var from = 0
    while from < word.count {
      var upTo = min(word.count, from + longest)
      var piece: Int32?
      while upTo > from {
        var text = from > 0 ? "##" : ""
        text.unicodeScalars.append(contentsOf: word[from..<upTo])
        if let number = numbers[text] {
          piece = number
          break
        }
        upTo -= 1
      }
      guard let piece else {
        result.append(unknown)
        return
      }
      found.append(piece)
      from = upTo
    }
    result += found
  }
}
