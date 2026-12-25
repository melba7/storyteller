// LOFI-FORK: what was said in the episodes heard before (see FORK.md and AdReader.swift).
// Foundation only.
import Foundation

/// An ad is said word for word in many episodes, and what a show talks about hardly ever is. So the
/// phone remembers what was said in the last weeks, and the ad reader is told about every line how
/// its words stand in those episodes. That needs no marks from the Mac: an ad that is new today is
/// known from its second time on, in whatever words it sells.
///
/// What is kept of an episode is one number for each place where `inARow` words follow each other.
/// `teach_said.py` counts by the same rules on the Mac: change one side only together with the other.
public struct SaidBefore: Sendable {
  /// The numbers about each line that `facts` gives.
  static let facts = 10
  /// So many words in a row have to be the same.
  static let inARow = 7
  /// Between two such passages up to this many words may be others: a name that was heard
  /// differently.
  static let hole = 3
  /// More words than this in one go are no ad: an earlier piece of a show is played again.
  static let replay = 500
  /// An episode with more than this share of the same passages is the same episode again, which came
  /// by another feed. With fewer than `long` passages that is only so when no other episode has as
  /// many of them: the start of a stream can be all ads, and those are in several episodes.
  static let twin = 0.7
  static let long = 1000

  /// What is remembered of one episode.
  public struct Episode: Sendable, Equatable {
    /// The show's id, as the finders are asked with it.
    public var show: String
    public var passages: SaidPassages

    public init(show: String, passages: SaidPassages) {
      self.show = show
      self.passages = passages
    }
  }

  public var episodes: [Episode]

  public init(episodes: [Episode] = []) {
    self.episodes = episodes
  }

  // MARK: The facts

  /// What is known of each line's words, `facts` numbers each: the share of them that an earlier
  /// episode has too; in how many episodes of the same show and of other shows they are; how long
  /// the longest stretch of such words through the line is; in what part of the show's own
  /// episodes the line is said; in how many episodes such a stretch begins and ends in it; how
  /// many episodes of the show and in all are remembered; and in how many other shows it is said.
  func facts(of lines: [String], show: String?) -> [Float] {
    var words: [UInt64] = []
    var lineOf: [Int] = []
    for (at, line) in lines.enumerated() {
      let mine = SaidPassages.words(of: line)
      words += mine
      lineOf += [Int](repeating: at, count: mine.count)
    }
    let places = SaidPassages.numbers(of: words).enumerated().map { (number: $1, at: $0) }
      .sorted { ($0.number, $0.at) < ($1.number, $1.at) }
    let common = episodes.map { $0.passages.common(with: places) }
    let alike = common.indices.filter { Double(common[$0].count) > Self.twin * Double(places.count) }
    let again = places.count >= Self.long || alike.count == 1 ? alike : []
    var count = Count(lineOf: lineOf, lines: lines.count)
    for (at, episode) in episodes.enumerated() where !again.contains(at) {
      count.add(common[at], of: episode.show, isSame: episode.show == show)
    }
    return count.facts()
  }

  /// Where the words that are `said` begin and end, with the short holes between them filled.
  private static func stretches(_ said: [Bool]) -> [Range<Int>] {
    var result: [Range<Int>] = []
    var at = 0
    while at < said.count {
      guard said[at] else {
        at += 1
        continue
      }
      let start = at
      while at < said.count, said[at] { at += 1 }
      if let last = result.last, start - last.upperBound <= hole {
        result[result.count - 1] = last.lowerBound..<at
      } else {
        result.append(start..<at)
      }
    }
    return result
  }

  /// How often each word was said, and how often a stretch began and ended in each line.
  private struct Count {
    let lineOf: [Int]
    let lines: Int
    var same: [Int]
    var other: [Int]
    /// The words said in each of the other shows.
    var shows: [String: [Bool]] = [:]
    var begun: [Int]
    var ended: [Int]
    var ofShow = 0
    var all = 0

    init(lineOf: [Int], lines: Int) {
      self.lineOf = lineOf
      self.lines = lines
      same = [Int](repeating: 0, count: lineOf.count)
      other = same
      begun = [Int](repeating: 0, count: lines)
      ended = begun
    }

    /// One more episode, with the places where its passages begin.
    mutating func add(_ places: [Int], of show: String, isSame: Bool) {
      all += 1
      if isSame { ofShow += 1 }
      guard !places.isEmpty else { return }
      var said = [Bool](repeating: false, count: lineOf.count)
      for place in places {
        for at in place..<(place + SaidBefore.inARow) { said[at] = true }
      }
      var before = isSame ? [] : shows.removeValue(forKey: show) ?? [Bool](repeating: false, count: said.count)
      for stretch in SaidBefore.stretches(said) where stretch.count <= SaidBefore.replay {
        begun[lineOf[stretch.lowerBound]] += 1
        ended[lineOf[stretch.upperBound - 1]] += 1
        for at in stretch {
          if isSame {
            same[at] += 1
          } else {
            other[at] += 1
            before[at] = true
          }
        }
      }
      if !isSame { shows[show] = before }
    }

    func facts() -> [Float] {
      let width = SaidBefore.facts
      var words = [Float](repeating: 0, count: lines)
      for line in lineOf { words[line] += 1 }
      var inShows = [Int](repeating: 0, count: lineOf.count)
      for said in shows.values {
        for at in said.indices where said[at] { inShows[at] += 1 }
      }
      func log(_ number: Int, _ scale: Double) -> Float { Float(log1p(Double(number)) / scale) }
      var result = [Float](repeating: 0, count: lines * width)
      for (at, line) in lineOf.enumerated() {
        let row = line * width
        result[row + 1] += log(same[at], 3)
        result[row + 2] += log(other[at], 3)
        result[row + 4] += Float(same[at])
        result[row + 9] += log(inShows[at], 3)
      }
      for stretch in SaidBefore.stretches(lineOf.indices.map { same[$0] + other[$0] > 0 }) {
        let length = log(stretch.count, 6)
        for at in stretch {
          let row = lineOf[at] * width
          result[row] += 1
          result[row + 3] = max(result[row + 3], length)
        }
      }
      for line in 0..<lines {
        let row = line * width
        for at in [0, 1, 2, 4, 9] { result[row + at] /= max(words[line], 1) }
        result[row + 4] = ofShow >= 2 ? result[row + 4] / Float(ofShow) : 0
        result[row + 5] = log(begun[line], 3)
        result[row + 6] = log(ended[line], 3)
        result[row + 7] = log(ofShow, 4)
        result[row + 8] = log(all, 7)
      }
      return result
    }
  }
}
