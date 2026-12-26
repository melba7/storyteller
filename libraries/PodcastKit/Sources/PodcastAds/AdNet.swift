// LOFI-FORK: the ad net: the small model that finds the ads in a transcript (see FORK.md).
// Foundation only; the sums are in AdNetMath.swift.
import Foundation

/// The phone's own finder of ads in the words of an episode. The Mac teaches it every night on all
/// the episodes Claude marked (`teach_net.py`). It takes a moment of the phone's processor, so it
/// also works with the screen locked, and it needs no network and none of Apple's models.
///
/// Every word and every pair of neighbouring words that is worth knowing has a row of numbers of its
/// own. A line of the transcript is the sum of its rows, beside a few facts about the line and what
/// is known of the show. A light net then looks from each line to the lines around it, up to some
/// minutes away, and gives seven scores: one for each of the word model's classes, and how much the
/// line looks like the first and like the last one of a break. `AdNetSpans` weighs whole breaks
/// with them.
public struct AdNet: Sendable {
  /// Where the Mac puts the file.
  public static let fileName = "ad-net.bin"

  /// What the head of the file says about this net.
  private struct Head: Decodable {
    var version: Int
    var sort: String
    /// Numbers for each word, for each show, and for each line inside the net.
    var word: Int
    var show: Int
    var line: Int
    /// How far apart the three lines are that each step of the net looks at.
    var steps: [Int]
    /// The feed address of each show, in the order of the table of shows. Its row 0 is for a show
    /// the net does not know.
    var shows: [String]
    var spans: AdNetSpans.Settings
    var trained: Trained?
  }

  /// How it was taught, and how well it found ads in episodes it never learned from.
  private struct Trained: Decodable {
    struct Check: Decodable { var anyAd: Numbers? }
    struct Numbers: Decodable {
      var precision: Double?
      var recall: Double?
    }
    var writtenAt: Double?
    var episodes: Int?
    var heldOut: Check?
  }

  /// The reader that has a say beside the net, when the Mac gave one, and what it is told: the name
  /// of a show by its id, and what was said in the episodes heard before.
  public var reader: AdReader?
  public var nameOf: @Sendable (String) -> String? = { _ in nil }
  public var said = SaidBefore()

  private let file: AdNetFile
  private let head: Head
  /// The words worth knowing: their hashes, in ascending order.
  private let list: [UInt32]
  /// The row of each show in the table of shows, by the reader's id for it.
  private let shows: [String: Int]

  /// Reads a file. Nil when it cannot be trusted. `showOf` turns the feed address the Mac names a
  /// show by into the id that `spans` is asked with.
  public init?(data: Data, showOf: MacFiles.ShowOf = MacFiles.feedAsShow) {
    guard let file = AdNetFile(data: data),
      let head = try? JSONDecoder().decode(Head.self, from: file.head), head.version == 1,
      head.sort == "words", head.spans.isUsable, AdNetSteps.areUsable(head.steps)
    else { return nil }
    let list = file.numbers("list")
    guard !list.isEmpty, zip(list, list.dropFirst()).allSatisfy({ $0 < $1 }),
      file.has("words", list.count, head.word), file.has("says", list.count, AdNetLines.outputs),
      file.hasLayer("around", 5 * AdNetLines.outputs, AdNetLines.outputs),
      file.has("shows", head.shows.count + 1, head.show),
      AdNetSteps.isWhole(
        file, inputs: head.word + head.show + AdNetLines.facts, line: head.line, steps: head.steps)
    else { return nil }
    self.file = file
    self.head = head
    self.list = list
    var rows: [String: Int] = [:]
    for (at, feed) in head.shows.enumerated() {
      if let show = showOf(feed) { rows[show] = at + 1 }
    }
    shows = rows
  }

  /// What the file says about how it was taught.
  public var info: TeachingFiles.ModelInfo {
    let check = head.trained?.heldOut?.anyAd
    return TeachingFiles.ModelInfo(
      writtenAt: head.trained?.writtenAt, episodes: head.trained?.episodes, precision: check?.precision,
      recall: check?.recall)
  }

  /// Loads the file at `url`, or nil when there is none or it cannot be trusted.
  public static func load(from url: URL, showOf: MacFiles.ShowOf = MacFiles.feedAsShow) -> AdNet? {
    guard let data = try? Data(contentsOf: url, options: .mappedIfSafe) else { return nil }
    return AdNet(data: data, showOf: showOf)
  }

  /// The ads and the credits in the lines, as the word model gives them. `show` is the id of the
  /// show when it is known, and `duration` the length of the whole episode. The lines may be only
  /// its start: `growing` says that it is still being heard.
  public func spans(
    lines: [NumberedLine], show: String? = nil, duration: Double?, growing: Bool = false
  ) -> [AdWordModel.Span] {
    let (rows, settings) = together(lines: lines, show: show, duration: duration)
    return AdNetSpans.find(rows: rows, lines: lines, settings: settings, growing: growing)
  }

  /// The chances of the word model's classes for each line, for the questions and the maybes.
  public func probabilities(
    lines: [NumberedLine], show: String? = nil, duration: Double?
  ) -> [[Double]] {
    together(lines: lines, show: show, duration: duration).rows.map(AdNetSpans.chances)
  }

  /// The scores of the net and of the reader beside it as one, and how they become ads. The net
  /// speaks alone when there is no reader, or when the task was cancelled before it had read all.
  private func together(
    lines: [NumberedLine], show: String?, duration: Double?
  ) -> (rows: [[Float]], settings: AdNetSpans.Settings) {
    let own = scores(lines: lines, show: show, duration: duration)
    guard let reader,
      let read = reader.scores(
        lines: lines, name: show.flatMap(nameOf), duration: duration,
        said: { said.facts(of: $0, show: show) })
    else { return (own, head.spans) }
    return (zip(own, read).map { AdNetSpans.mix($0, $1, share: reader.share) }, reader.spans)
  }

  /// The net's own seven scores (`AdNetLines.outputs`) of each line.
  func scores(lines: [NumberedLine], show: String?, duration: Double?) -> [[Float]] {
    guard !lines.isEmpty else { return [] }
    let outputs = AdNetLines.outputs
    let width = head.word + head.show + AdNetLines.facts
    let words = lines.map { AdNetLines.words(of: $0.text) }
    let known = words.map { $0.hashes.compactMap(row) }
    let unknown = zip(words, known).map { all, known in
      1 - Float(known.count) / Float(max(all.hashes.count, 1))
    }
    let facts = AdNetLines.facts(lines, words: words, unknown: unknown, duration: duration)
    let showRow = show.flatMap { shows[$0] } ?? 0
    var x = [Float](repeating: 0, count: lines.count * width)
    var own = [Float](repeating: 0, count: lines.count * outputs)
    x.withUnsafeMutableBufferPointer { x in
      own.withUnsafeMutableBufferPointer { own in
        for (i, rows) in known.enumerated() {
          let line = x.baseAddress! + i * width
          for row in rows {
            file.add("words", row: row, to: line)
            file.add("says", row: row, to: own.baseAddress! + i * outputs)
          }
          let scale = 1 / Float(rows.count + 1).squareRoot()
          for k in 0..<head.word { line[k] *= scale }
          file.add("shows", row: showRow, to: line + head.word)
          for k in 0..<AdNetLines.facts { line[head.word + head.show + k] = facts[i * AdNetLines.facts + k] }
        }
      }
    }
    // The net's own scores, what the line's words say by themselves, and what those of the lines
    // around say.
    var out = AdNetSteps.run(file, x, line: head.line, steps: head.steps)
    let around = AdNetMath.layer(
      AdNetMath.beside(own, places: [-2, -1, 0, 1, 2], columns: outputs), file.matrix("around"),
      file.matrix("around.add"), inner: 5 * outputs)
    for k in out.indices { out[k] += own[k] + around[k] }
    return lines.indices.map { Array(out[($0 * outputs)..<(($0 + 1) * outputs)]) }
  }

  /// The row of the word or pair with this hash, or nil when the net does not know it.
  private func row(of hash: UInt32) -> Int? {
    var low = 0
    var high = list.count
    while low < high {
      let middle = (low + high) / 2
      if list[middle] < hash { low = middle + 1 } else { high = middle }
    }
    return low < list.count && list[low] == hash ? low : nil
  }
}
