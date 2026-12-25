// LOFI-FORK: the passages of one episode, as `SaidBefore` remembers them (see FORK.md).
// Foundation only.
import Foundation

/// One number for each place of an episode where `SaidBefore.inARow` words follow each other, in
/// ascending order and each once. They come from a file that the system can put away and read
/// again as it likes, so a month of episodes takes no memory of the app's.
public struct SaidPassages: Sendable, Equatable {
  /// The numbers, eight bytes each, the lowest byte first.
  public let data: Data

  /// Reads what `data` was of an earlier one. Nil when it is no whole list of numbers.
  public init?(data: Data) {
    guard data.count % 8 == 0 else { return nil }
    self.data = data
  }

  /// The passages of an episode with these lines.
  public init(lines: [String]) {
    let numbers = Set(Self.numbers(of: lines.flatMap(Self.words))).sorted()
    data = numbers.map(\.littleEndian).withUnsafeBytes { Data($0) }
  }

  public var count: Int { data.count / 8 }

  /// The places whose number is also one of these. `places` are in ascending order.
  func common(with places: [(number: UInt64, at: Int)]) -> [Int] {
    data.withUnsafeBytes { bytes in
      var result: [Int] = []
      var at = 0
      let count = bytes.count / 8
      func number(_ at: Int) -> UInt64 {
        UInt64(littleEndian: bytes.loadUnaligned(fromByteOffset: at * 8, as: UInt64.self))
      }
      for place in places {
        while at < count, number(at) < place.number { at += 1 }
        guard at < count else { break }
        if number(at) == place.number { result.append(place.at) }
      }
      return result
    }
  }

  // MARK: The words

  private static let seed: UInt64 = 1_469_598_103_934_665_603
  private static let factor: UInt64 = 1_099_511_628_211

  /// A number for each word: the letters a to z and the figures that stand together, in small
  /// letters. An apostrophe counts for nothing.
  static func words(of text: String) -> [UInt64] {
    var result: [UInt64] = []
    var word: UInt64?
    for sign in text.lowercased().unicodeScalars {
      switch sign.value {
      case 0x30...0x39, 0x61...0x7A:
        word = ((word ?? seed) ^ UInt64(sign.value)) &* factor
      case 0x27, 0x2019:
        continue
      default:
        if let whole = word { result.append(whole) }
        word = nil
      }
    }
    if let whole = word { result.append(whole) }
    return result
  }

  /// A number for a text as it is.
  static func number(of text: String) -> UInt64 {
    text.utf8.reduce(seed) { ($0 ^ UInt64($1)) &* factor }
  }

  /// A number for every `SaidBefore.inARow` words that follow each other.
  static func numbers(of words: [UInt64]) -> [UInt64] {
    guard words.count >= SaidBefore.inARow else { return [] }
    return (0...(words.count - SaidBefore.inARow)).map { at in
      words[at..<(at + SaidBefore.inARow)].reduce(seed) { ($0 ^ $1) &* factor }
    }
  }
}
