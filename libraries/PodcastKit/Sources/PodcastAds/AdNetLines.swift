// LOFI-FORK: what the ad net sees of a transcript line (see FORK.md and AdNet.swift). Foundation only.
import Foundation

/// The words of a line as numbers, and the facts about it. The Mac's trainer (`teach_net.py`) counts
/// by the same rules: change one side only together with the other.
enum AdNetLines {
  /// How many facts about each line go into the net beside its words.
  static let facts = 21
  /// What comes out for each line: a score for each of the word model's five classes
  /// (`AdWordModel.classes`), one for the first line of a break of ads and one for the last.
  static let outputs = 7

  /// The words and the pairs of neighbouring words of a line, each once.
  struct Words: Sendable, Equatable {
    /// Their hashes (the word model's, with all its 32 bits).
    var hashes: [UInt32]
    /// How many words the line has, the same ones counted again.
    var count: Int
  }

  static func words(of text: String) -> Words {
    let words = AdWordModel.tokens(text)
    var found = Set<UInt32>()
    for (at, word) in words.enumerated() {
      found.insert(hash("u:" + word))
      if at > 0 { found.insert(hash("b:" + words[at - 1] + " " + word)) }
    }
    return Words(hashes: found.sorted(), count: words.count)
  }

  static func hash(_ feature: String) -> UInt32 { UInt32(AdWordModel.bucket(feature, buckets: 1 << 32)) }

  /// The facts about every line, `facts` numbers each: those about its time (`times`), whether it
  /// seems to end in a silence, a few signs of its text, and the share of its words the net does not
  /// know (`unknown`). `duration` is the length of the whole episode when it is known.
  static func facts(
    _ lines: [NumberedLine], words: [Words], unknown: [Float], duration: Double?
  ) -> [Float] {
    var result: [Float] = []
    result.reserveCapacity(lines.count * facts)
    let ends = ends(of: lines, duration: duration)
    var endedBefore = false
    for (i, line) in lines.enumerated() {
      let count = words[i].count
      var row = times(from: line.start, to: ends[i], count: count, duration: duration)
      row.append(min(log1p(max(0, long(line.start, ends[i]) - 0.37 * Double(count) - 0.2)), 3))
      let signs = Signs(line.text)
      row += [signs.ends, signs.asks, signs.opens, signs.counts, signs.links, count <= 2, endedBefore]
        .map { $0 ? 1 : 0 }
      endedBefore = signs.ends
      result += row.map(Float.init)
      result.append(unknown[i])
    }
    return result
  }

  /// When each line ends. A line lasts until the next one starts, as in the Mac's texts, where the
  /// end of the last word is not known. The last one lasts until the end of the episode, or 5 seconds
  /// when that is not known or far away, because the lines are only the start of the episode then.
  static func ends(of lines: [NumberedLine], duration: Double?) -> [Double] {
    guard let last = lines.last else { return [] }
    let whole = known(duration) ?? 0
    let end = whole > last.start && whole - last.start <= 30 ? whole : last.start + 5
    return lines.dropFirst().map(\.start) + [end]
  }

  /// Twelve facts about a line of `count` words: how long it is, how many words it has and how fast
  /// it is spoken, and how far it is from the start and the end of the episode.
  static func times(from start: Double, to end: Double, count: Int, duration: Double?) -> [Double] {
    let long = long(start, end)
    let count = Double(count)
    let row = [
      log1p(long) / 3, log1p(count) / 4, log((count + 1) / (long + 0.5)) / 2,
      exp(-start / 30), exp(-start / 120), exp(-start / 600),
    ]
    guard let whole = known(duration) else { return row + [0, 0, 0, 0, 0, 0] }
    let left = max(whole - end, 0)
    return row + [
      exp(-left / 30), exp(-left / 120), exp(-left / 600), min(start / max(whole, 1), 1.5),
      log(max(whole, 1)) / 10, 1,
    ]
  }

  private static func long(_ start: Double, _ end: Double) -> Double { max(end - start, 0.05) }

  private static func known(_ duration: Double?) -> Double? {
    duration.flatMap { $0.isFinite && $0 > 0 ? $0 : nil }
  }

  /// What a line's text shows: whether it ends a sentence or asks something, starts with a capital
  /// letter, has a digit in it, or names a web address.
  private struct Signs {
    var ends = false
    var asks = false
    var opens = false
    var counts = false
    var links = false

    init(_ text: String) {
      let bytes = Array(text.trimmingCharacters(in: .whitespacesAndNewlines).utf8)
      if let last = bytes.last {
        asks = last == UInt8(ascii: "?")
        ends = asks || last == UInt8(ascii: ".") || last == UInt8(ascii: "!")
      }
      opens = bytes.first.map { (65...90).contains($0) } ?? false
      counts = bytes.contains { (48...57).contains($0) }
      let low = text.lowercased()
      links = low.contains("http") || low.contains(".com") || low.contains(" dot com")
    }
  }
}
