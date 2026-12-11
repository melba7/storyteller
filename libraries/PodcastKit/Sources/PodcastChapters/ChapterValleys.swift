// LOFI-FORK: where the talk changes subject, the TextTiling way (see FORK.md). Plain values only.
//
// The spoken lines are grouped into blocks of about a minute. Each gap between two blocks gets a
// similarity (the words of the three blocks before it against the three after it) and a depth:
// how far the similarity has dropped from the highest point on each side. A deep valley is a
// change of subject.
import Foundation
import PodcastTranscripts

/// A gap between two blocks of talk, where a chapter could start.
struct ChapterGap: Equatable {
  /// The start of the first line after the gap.
  var time: Double
  var depth: Double
}

enum ChapterValleys {
  /// About how long a block of talk is, in seconds.
  static let blockSeconds = 60.0
  /// How many blocks are compared on each side of a gap.
  static let reach = 3

  /// Every gap between blocks of the spoken lines (already in order and free of ads), with its
  /// depth, in time order.
  static func gaps(of talk: [TranscriptLine]) -> [ChapterGap] {
    let blocks = blocks(of: talk)
    guard blocks.count >= 2 else { return [] }
    let scores = (1..<blocks.count).map { gap -> Double in
      let left = merged(blocks[max(0, gap - reach)..<gap])
      let right = merged(blocks[gap..<min(blocks.count, gap + reach)])
      return cosine(left, right)
    }
    return scores.indices.map { index in
      var left = index
      while left > 0 && scores[left - 1] >= scores[left] { left -= 1 }
      var right = index
      while right < scores.count - 1 && scores[right + 1] >= scores[right] { right += 1 }
      let depth = (scores[left] - scores[index]) + (scores[right] - scores[index])
      return ChapterGap(time: blocks[index + 1].start, depth: depth)
    }
  }

  /// The gaps deeper than the mean depth plus half a standard deviation, deepest first (earlier
  /// first among equals).
  static func deep(_ gaps: [ChapterGap]) -> [ChapterGap] {
    guard !gaps.isEmpty else { return [] }
    let count = Double(gaps.count)
    let mean = gaps.reduce(0) { $0 + $1.depth } / count
    let variance = gaps.reduce(0) { $0 + ($1.depth - mean) * ($1.depth - mean) } / count
    let limit = mean + 0.5 * variance.squareRoot()
    return gaps.filter { $0.depth > limit }.sorted { ($1.depth, $0.time) < ($0.depth, $1.time) }
  }

  // MARK: Blocks and words

  private struct Block {
    var start: Double
    var counts: [String: Int]
  }

  private static func blocks(of talk: [TranscriptLine]) -> [Block] {
    var blocks: [Block] = []
    var slot: Int?
    for line in talk {
      let at = Int(line.start / blockSeconds)
      if at != slot {
        blocks.append(Block(start: line.start, counts: [:]))
        slot = at
      }
      for word in words(in: line.text) { blocks[blocks.count - 1].counts[word, default: 0] += 1 }
    }
    return blocks
  }

  private static func merged(_ blocks: ArraySlice<Block>) -> [String: Int] {
    var total: [String: Int] = [:]
    for block in blocks {
      for (word, count) in block.counts { total[word, default: 0] += count }
    }
    return total
  }

  /// The cosine of the angle between two word counts: 1 for the same mix of words, 0 for none
  /// in common (and for a side with no words at all).
  private static func cosine(_ left: [String: Int], _ right: [String: Int]) -> Double {
    var dot = 0.0
    for (word, count) in left { dot += Double(count * (right[word] ?? 0)) }
    let leftSize = left.values.reduce(0.0) { $0 + Double($1 * $1) }.squareRoot()
    let rightSize = right.values.reduce(0.0) { $0 + Double($1 * $1) }.squareRoot()
    guard leftSize > 0, rightSize > 0 else { return 0 }
    return dot / (leftSize * rightSize)
  }

  /// The lower-case words of a line that say something: three letters or more, not a stop word.
  static func words(in text: String) -> [String] {
    let plain = text.lowercased().replacingOccurrences(of: "'", with: "")
      .replacingOccurrences(of: "’", with: "")
    return plain.split(whereSeparator: { !($0.isLetter || $0.isNumber) }).map(String.init)
      .filter { $0.count >= 3 && !stopWords.contains($0) }
  }

  private static let stopWords: Set<String> = [
    "the", "and", "but", "for", "nor", "yet", "are", "was", "were", "been", "being", "have", "has",
    "had", "does", "did", "will", "would", "could", "should", "can", "may", "might", "must", "this",
    "that", "these", "those", "there", "here", "with", "from", "into", "onto", "about", "over",
    "than", "then", "them", "they", "their", "what", "when", "where", "which", "who", "whom", "why",
    "how", "not", "you", "your", "yours", "our", "ours", "his", "her", "hers", "its", "him", "she",
    "just", "like", "really", "very", "also", "some", "any", "all", "out", "off", "too", "dont",
    "thats", "youre", "theyre", "ive", "im", "well", "yeah", "okay", "right", "know", "think",
    "going", "got", "get", "one", "now", "because", "so", "such",
  ]
}
