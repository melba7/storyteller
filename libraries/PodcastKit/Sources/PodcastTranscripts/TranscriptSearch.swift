// LOFI-FORK: the podcast transcripts' search rules (see FORK.md). Foundation only.
import Foundation

/// Finds the words a listener typed in the lines of transcripts.
///
/// Text is compared lower case, with accents folded, punctuation dropped and spaces
/// collapsed. A line matches when it holds the query's words as a phrase. When no line of the
/// episode does, a line matches when it holds all of the query's words.
public enum TranscriptSearch {
  /// A query shorter than this (after normalising) finds nothing.
  public static let minimumLength = 3
  public static let hitsPerEpisode = 3
  public static let hitsInAll = 50

  /// One matching line, with the lines around it for context ("" at the ends).
  public struct Hit: Sendable, Equatable {
    public var start: Double
    public var text: String
    public var before: String
    public var after: String
  }

  public struct EpisodeHits: Sendable, Equatable {
    public var episodeId: String
    public var hits: [Hit]
  }

  /// Lower case, accents folded, apostrophes dropped, other punctuation as a space, spaces
  /// collapsed and trimmed.
  public static func normalise(_ text: String) -> String {
    if let plain = plainBytes(text) { return String(decoding: plain, as: UTF8.self) }
    return folded(text)
  }

  /// What `normalise` makes of a text with only the letters, digits and punctuation of English,
  /// which nearly every line is, or nil for any other text. It goes by bytes and not by
  /// characters, so it is many times quicker.
  static func plainBytes(_ text: String) -> [UInt8]? {
    var kept: [UInt8] = []
    kept.reserveCapacity(text.utf8.count)
    var gap = false
    var bytes = text.utf8.makeIterator()
    while let byte = bytes.next() {
      switch byte {
      case UInt8(ascii: "a")...UInt8(ascii: "z"), UInt8(ascii: "0")...UInt8(ascii: "9"),
        UInt8(ascii: "A")...UInt8(ascii: "Z"):
        if gap, !kept.isEmpty { kept.append(space) }
        gap = false
        // This bit makes a capital letter a small one, and every digit has it already.
        kept.append(byte | 0x20)
      case UInt8(ascii: "'"): break
      case 0..<0x80: gap = true
      case 0xE2:
        // U+2010 to U+2027: dashes, quotation marks (two of them are apostrophes) and dots.
        guard bytes.next() == 0x80, let last = bytes.next(), 0x90...0xA7 ~= last else { return nil }
        if last != 0x98, last != 0x99 { gap = true }
      default: return nil
      }
    }
    return kept
  }

  private static let space = UInt8(ascii: " ")

  static func folded(_ text: String) -> String {
    let folded = text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
      .lowercased()
    var kept = ""
    for character in folded {
      if character == "'" || character == "\u{2019}" || character == "\u{2018}" { continue }
      kept.append(character.isLetter || character.isNumber ? character : " ")
    }
    return kept.split(separator: " ").joined(separator: " ")
  }

  /// The hits in one episode's lines, in the order spoken, at most `hitsPerEpisode`.
  public static func search(_ query: String, in lines: [TranscriptLine]) -> [Hit] {
    guard let words = queryWords(query) else { return [] }
    return hits(at: matchingLines(words, in: lines).lines, in: lines)
  }

  /// The words of the query, or nil when it is too short to search.
  static func queryWords(_ query: String) -> [String]? {
    let normalised = normalise(query)
    guard normalised.count >= minimumLength else { return nil }
    return normalised.split(separator: " ").map(String.init)
  }

  /// The indexes of the matching lines, and whether they hold the words as a phrase.
  static func matchingLines(_ words: [String], in lines: [TranscriptLine]) -> (lines: [Int], phrase: Bool) {
    let spoken = lines.map { wholeWords($0.text) }
    let together = wholeWords(words.joined(separator: " "))
    let phrase = spoken.indices.filter { holds(spoken[$0], together) }
    if !phrase.isEmpty { return (phrase, true) }
    let apart = words.map(wholeWords)
    return (
      spoken.indices.filter { index in apart.allSatisfy { holds(spoken[index], $0) } }, false)
  }

  /// The normalised words of a text with a space before and after each, so that one text holds
  /// another only as whole words.
  private static func wholeWords(_ text: String) -> [UInt8] {
    let words =
      plainBytes(text) ?? Array(folded(text).precomposedStringWithCanonicalMapping.utf8)
    return [space] + words + [space]
  }

  /// Whether `line` has `words` in it somewhere.
  private static func holds(_ line: [UInt8], _ words: [UInt8]) -> Bool {
    guard line.count >= words.count else { return false }
    return line.withUnsafeBufferPointer { line in
      words.withUnsafeBufferPointer { words in
        (0...(line.count - words.count)).contains { start in
          words.indices.allSatisfy { line[start + $0] == words[$0] }
        }
      }
    }
  }

  /// The first `hitsPerEpisode` of these lines as hits, with the lines around them.
  static func hits(at matching: [Int], in lines: [TranscriptLine]) -> [Hit] {
    matching.prefix(hitsPerEpisode).map { index in
      Hit(
        start: lines[index].start,
        text: lines[index].text,
        before: index > 0 ? lines[index - 1].text : "",
        after: index + 1 < lines.count ? lines[index + 1].text : "")
    }
  }

  /// The hits of each episode that has any, stopping once `hitsInAll` are found: a lazy sequence
  /// reads no episode after that.
  public static func search(
    _ query: String, episodes: some Sequence<(id: String, lines: [TranscriptLine])>
  ) -> [EpisodeHits] {
    guard queryWords(query) != nil else { return [] }
    var found: [EpisodeHits] = []
    var count = 0
    for episode in episodes {
      let room = hitsInAll - count
      if room <= 0 { break }
      let hits = Array(search(query, in: episode.lines).prefix(room))
      if hits.isEmpty { continue }
      found.append(EpisodeHits(episodeId: episode.id, hits: hits))
      count += hits.count
    }
    return found
  }
}
