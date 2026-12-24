// LOFI-FORK: how the ad reader gets a transcript (see FORK.md and AdReader.swift). Foundation only.
import Foundation

/// The windows of whole lines the reader reads, and what it is told about each line beside them.
/// The Mac's trainer (`teach_reader.py`) cuts and counts by the same rules: change one side only
/// together with the other.
enum AdReaderLines {
  /// The facts about each line that go into the net over the lines.
  static let facts = 13
  /// No more pieces than this of a line are read, and of the show's name.
  static let mostPieces = 200
  static let mostOfName = 12

  /// Neighbouring lines read in one go.
  struct Window: Sendable, Equatable {
    /// The pieces: the opening, the show's name, and every line with its closing mark.
    var pieces: [Int32]
    /// The index of the first line, and where the pieces of each line stand. The closing mark of a
    /// line comes right after them.
    var first: Int
    var lines: [Range<Int>]
  }

  /// The lines `range` cut into windows of at most `size` pieces, each filled with whole lines.
  /// `most` is how many windows are wanted.
  static func windows(
    _ lines: [[Int32]], range: Range<Int>, name: [Int32], size: Int, words: AdReaderWords,
    most: Int = .max
  ) -> [Window] {
    let head = [words.opening] + (name.isEmpty ? [] : name + [words.closing])
    var result: [Window] = []
    var window = Window(pieces: head, first: range.lowerBound, lines: [])
    for i in range {
      let line = lines[i].prefix(max(size - head.count - 1, 0))
      if window.pieces.count + line.count + 1 > size {
        result.append(window)
        if result.count >= most { return result }
        window = Window(pieces: head, first: i, lines: [])
      }
      window.lines.append(window.pieces.count..<(window.pieces.count + line.count))
      window.pieces += line
      window.pieces.append(words.closing)
    }
    if !window.lines.isEmpty { result.append(window) }
    return result
  }

  /// All the windows of a transcript: one after the other, and a second row that starts in the
  /// middle of each of them, so every line stands well inside at least one window. A transcript
  /// that grows keeps its earlier windows, so what was read of them can be kept too.
  static func allWindows(_ lines: [[Int32]], name: [Int32], size: Int, words: AdReaderWords) -> [Window] {
    var result = windows(lines, range: 0..<lines.count, name: name, size: size, words: words)
    guard result.count > 1 else { return result }
    let firsts = result.map(\.first) + [lines.count]
    for (a, b) in zip(firsts, firsts.dropFirst()) where b - a > 1 {
      let middle = (a + b) / 2
      let upTo = min(lines.count, middle + b - a)
      result += windows(lines, range: middle..<upTo, name: name, size: size, words: words, most: 1)
    }
    return result
  }

  /// For each line the window it is read from (the one with the most words on its shorter side)
  /// and which line of that window it is. The start and the end of the transcript count as far
  /// away, because there is nothing more to read.
  static func places(of windows: [Window], lines count: Int, size: Int) -> [(window: Int, line: Int)] {
    var best = [Int](repeating: -1, count: count)
    var places = [(window: Int, line: Int)](repeating: (0, 0), count: count)
    for (w, window) in windows.enumerated() {
      for (k, line) in window.lines.enumerated() {
        let before = window.first > 0 ? line.upperBound : size
        let isLast = window.first + window.lines.count >= count
        let after = isLast ? size : window.pieces.count - line.upperBound
        let i = window.first + k
        if min(before, after) > best[i] {
          best[i] = min(before, after)
          places[i] = (w, k)
        }
      }
    }
    return places
  }

  /// The rows of a line's own words in the table of `rows` rows: one for each piece and one for each
  /// pair of neighbouring pieces, as often as they come.
  static func own(_ pieces: [Int32], rows: Int) -> [Int] {
    let numbers = pieces.map(Int.init)
    return numbers.map { $0 % rows }
      + zip(numbers, numbers.dropFirst()).map { a, b -> Int in (a * 1_000_003 + b * 31 + 7) % rows }
  }

  /// The facts about every line, `facts` numbers each: the ad net's about the time (counted in
  /// pieces instead of words), and one that is always nothing.
  static func facts(_ lines: [NumberedLine], pieces: [Int], duration: Double?) -> [Float] {
    let ends = AdNetLines.ends(of: lines, duration: duration)
    var result: [Float] = []
    result.reserveCapacity(lines.count * facts)
    for (i, line) in lines.enumerated() {
      result += AdNetLines.times(from: line.start, to: ends[i], count: pieces[i], duration: duration)
        .map(Float.init)
      result.append(0)
    }
    return result
  }
}
