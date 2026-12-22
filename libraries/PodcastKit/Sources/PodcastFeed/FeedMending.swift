import Foundation

// A feed that is not quite XML. One stray character in one episode's notes is enough to make the
// XML reader refuse the whole feed, and with it every new episode of the show.

extension FeedParser {
  /// A copy of a feed that the XML reader refused, with what feeds most often get wrong put right:
  /// something before the first tag, characters XML does not allow, an `&` that starts nothing XML
  /// knows ("Q&A", "&nbsp;") and bytes that are not UTF-8. Nil when there is nothing to put right.
  static func mended(_ data: Data) -> Data? {
    guard let start = data.firstIndex(of: UInt8(ascii: "<")) else { return nil }
    let feed = data[start...]
    // Bytes that are not UTF-8 become "�". In another encoding they are its letters.
    let bytes = isUTF8(feed) ? Array(String(decoding: feed, as: UTF8.self).utf8) : Array(feed)

    var mended: [UInt8] = []
    mended.reserveCapacity(bytes.count + 256)
    var inCDATA = false
    var index = 0
    while index < bytes.count {
      let byte = bytes[index]
      if byte < 0x20, byte != 0x09, byte != 0x0A, byte != 0x0D {
        index += 1
        continue
      }
      if inCDATA {
        if byte == UInt8(ascii: "]"), starts(bytes, at: index, with: "]]>") { inCDATA = false }
      } else if byte == UInt8(ascii: "<"), starts(bytes, at: index, with: "<![CDATA[") {
        inCDATA = true
      } else if byte == UInt8(ascii: "&") {
        switch reference(in: bytes, at: index) {
        case .known:
          break
        case .notAllowed(let length):
          index += length
          continue
        case .none:
          mended.append(contentsOf: Array("&amp;".utf8))
          index += 1
          continue
        }
      }
      mended.append(byte)
      index += 1
    }
    let result = Data(mended)
    return result == data ? nil : result
  }

  /// Whether the feed says it is UTF-8, or says nothing (which means the same).
  private static func isUTF8(_ feed: Data) -> Bool {
    let first = String(decoding: feed.prefix(200), as: UTF8.self).lowercased()
    guard first.hasPrefix("<?xml"), let end = first.range(of: "?>"),
      let encoding = first[..<end.lowerBound].range(of: "encoding")
    else { return true }
    return first[encoding.upperBound..<end.lowerBound].contains("utf-8")
  }

  private static func starts(_ bytes: [UInt8], at index: Int, with text: String) -> Bool {
    bytes[index...].starts(with: text.utf8)
  }

  private enum Reference {
    /// One of XML's own names, or the number of a character it allows.
    case known
    /// The number of a character XML does not allow, with the length of the whole reference.
    case notAllowed(length: Int)
    /// A plain `&`, or a name only HTML knows.
    case none
  }

  private static func reference(in bytes: [UInt8], at index: Int) -> Reference {
    let rest = bytes[(index + 1)...].prefix(12)
    guard let end = rest.firstIndex(of: UInt8(ascii: ";")) else { return .none }
    let name = String(decoding: rest[..<end], as: UTF8.self)
    if ["amp", "lt", "gt", "quot", "apos"].contains(name) { return .known }
    guard name.hasPrefix("#") else { return .none }
    let digits = name.dropFirst()
    let number = digits.hasPrefix("x") ? UInt32(digits.dropFirst(), radix: 16) : UInt32(digits)
    guard let number else { return .none }
    switch number {
    case 0x09, 0x0A, 0x0D, 0x20...0xD7FF, 0xE000...0xFFFD, 0x10000...0x10FFFF: return .known
    default: return .notAllowed(length: end - index + 1)
    }
  }
}
